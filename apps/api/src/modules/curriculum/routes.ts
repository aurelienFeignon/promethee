import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  catalogSchema,
  skillsSchema,
  exerciseSchema,
  exerciseAnswerSchema,
  exerciseResultSchema,
  exerciseSourceSchema,
  historySchema,
  historyQuerySchema,
  completionSchema,
  bookmarkSchema,
  bookmarkInputSchema,
  courseSchema,
  lessonSchema,
  contentLocaleSchema,
  slugSchema,
  stepsSchema,
  errorSchema,
} from '@promethee/contracts'
import type {
  ContentLocale,
  ExerciseChoice,
  ExerciseSource,
  Profile,
} from '@promethee/contracts'
import type { CurriculumRepository } from '@promethee/database'
import { resolveLocale } from '@promethee/i18n/locales'

interface Options {
  repository: CurriculumRepository
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
}

const lessonParams = z.object({
  courseSlug: slugSchema,
  moduleSlug: slugSchema,
  lessonSlug: slugSchema,
})
const lessonRoute = '/paths/:courseSlug/modules/:moduleSlug/lessons/:lessonSlug'

function selectText<T extends { locale: string }>(
  values: T[],
  language: ContentLocale,
) {
  const value =
    values.find(({ locale }) => locale === language) ??
    values.find(({ locale }) => locale === 'fr')
  if (!value) throw new Error('Published curriculum has no French translation')
  return { ...value, locale: contentLocaleSchema.parse(value.locale) }
}

function exerciseText(source: ExerciseSource, language: ContentLocale) {
  return language === 'en' && source.en
    ? { text: source.en, locale: 'en' as const }
    : { text: source.fr, locale: 'fr' as const }
}

function evaluate(
  source: ExerciseSource,
  selected: ExerciseChoice,
  language: ContentLocale,
) {
  return {
    selected,
    correct: selected === source.correct,
    explanation: exerciseText(source, language).text.explanation,
  }
}

function setContentLanguage(reply: FastifyReply, locales: ContentLocale[]) {
  if (locales.length)
    reply.header('Content-Language', [...new Set(locales)].join(', '))
}

export const curriculumRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, getProfile },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profiles = new WeakMap<FastifyRequest, Profile>()
  app.addHook('onRequest', async (request, reply) => {
    reply.header('Vary', 'Accept-Language')
    const profile = await getProfile(request)
    if (!profile) {
      return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
    }
    profiles.set(request, profile)
  })

  app.get(
    '/me/skills',
    { schema: { response: { 200: skillsSchema, 401: errorSchema } } },
    async (request, reply) => {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const courseSlug = 'freecad'
      const moduleSlug = 'discovery'
      const lessonSlug = 'first-sketch'
      const lesson = await repository.getPublishedLesson(
        courseSlug,
        moduleSlug,
        lessonSlug,
        new Date(),
      )
      if (!lesson) return reply.status(200).send([])
      const [completion, exercise] = await Promise.all([
        repository.getCompletion(profile.id, lesson.id),
        repository.getExercise(lesson.id, profile.id),
      ])
      const exercisePassedAt = exercise?.results[0]?.firstCorrectAt ?? null
      const level = !completion
        ? 'NOT_STARTED'
        : exercisePassedAt
          ? 'GUIDED_PRACTICE'
          : 'DISCOVERY'
      const language = resolveLocale(request.headers['accept-language'])
      const { title, locale } = selectText(lesson.translations, language)
      setContentLanguage(reply, [locale])
      return reply.status(200).send([
        {
          skill: 'freecad-first-sketch',
          level,
          badge: 'first-sketch',
          earnedAt: completion?.completedAt.toISOString() ?? null,
          exercisePassedAt: exercisePassedAt?.toISOString() ?? null,
          exerciseAvailable: Boolean(exercise),
          evidence: { courseSlug, moduleSlug, lessonSlug, title, locale },
        },
      ])
    },
  )

  app.get(
    '/me/learning-history',
    {
      schema: {
        querystring: historyQuerySchema,
        response: { 200: historySchema, 400: errorSchema, 401: errorSchema },
      },
    },
    async (request, reply) => {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const pageSize = 20
      const { page } = request.query
      const language = resolveLocale(request.headers['accept-language'])
      const completions = await repository.listCompletions(
        profile.id,
        new Date(),
        (page - 1) * pageSize,
        pageSize + 1,
      )
      const entries = completions
        .slice(0, pageSize)
        .map(({ completedAt, lesson }) => {
          const { title, locale } = selectText(lesson.translations, language)
          return {
            title,
            locale,
            lessonSlug: lesson.slug,
            moduleSlug: lesson.module.slug,
            courseSlug: lesson.module.course.slug,
            completedAt: completedAt.toISOString(),
          }
        })
      setContentLanguage(
        reply,
        entries.map(({ locale }) => locale),
      )
      return reply
        .status(200)
        .send({ entries, hasMore: completions.length > pageSize })
    },
  )

  app.get(
    '/paths',
    { schema: { response: { 200: catalogSchema, 401: errorSchema } } },
    async (request, reply) => {
      const language = resolveLocale(request.headers['accept-language'])
      const response = (await repository.listPublished(new Date())).map(
        ({ slug, translations }) => {
          const { title, summary, locale } = selectText(translations, language)
          return { slug, title, summary, locale }
        },
      )
      setContentLanguage(
        reply,
        response.map(({ locale }) => locale),
      )
      return reply.status(200).send(response)
    },
  )

  app.get(
    '/paths/:courseSlug',
    {
      schema: {
        params: z.object({ courseSlug: slugSchema }),
        response: { 200: courseSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const language = resolveLocale(request.headers['accept-language'])
      const course = await repository.getPublished(
        request.params.courseSlug,
        new Date(),
      )
      if (!course)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const { title, summary, locale } = selectText(
        course.translations,
        language,
      )
      const locales = [locale]
      const modules = course.modules.map((module) => {
        const text = selectText(module.translations, language)
        locales.push(text.locale)
        return {
          slug: module.slug,
          title: text.title,
          locale: text.locale,
          lessons: module.lessons.map((lesson) => {
            const { title, locale } = selectText(lesson.translations, language)
            locales.push(locale)
            return { slug: lesson.slug, minutes: lesson.minutes, title, locale }
          }),
        }
      })
      setContentLanguage(reply, locales)
      return reply
        .status(200)
        .send({ slug: course.slug, title, summary, locale, modules })
    },
  )

  app.get(
    lessonRoute,
    {
      schema: {
        params: lessonParams,
        response: { 200: lessonSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { courseSlug, moduleSlug, lessonSlug } = request.params
      const lesson = await repository.getPublishedLesson(
        courseSlug,
        moduleSlug,
        lessonSlug,
        new Date(),
      )
      if (!lesson)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const language = resolveLocale(request.headers['accept-language'])
      const { title, summary, locale, steps } = selectText(
        lesson.translations,
        language,
      )
      setContentLanguage(reply, [locale])
      return reply.status(200).send({
        courseSlug,
        moduleSlug,
        slug: lesson.slug,
        minutes: lesson.minutes,
        title,
        summary,
        locale,
        steps: stepsSchema.parse(steps),
      })
    },
  )
  app.route({
    method: ['GET', 'POST'],
    url: lessonRoute + '/completion',
    schema: {
      params: lessonParams,
      response: {
        200: completionSchema,
        401: errorSchema,
        403: errorSchema,
        404: errorSchema,
      },
    },
    async handler(request, reply) {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const { courseSlug, moduleSlug, lessonSlug } = request.params
      const lesson = await repository.getPublishedLesson(
        courseSlug,
        moduleSlug,
        lessonSlug,
        new Date(),
      )
      if (!lesson)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const completion = await (request.method === 'POST'
        ? repository.completeLesson(profile.id, lesson.id)
        : repository.getCompletion(profile.id, lesson.id))
      return reply
        .status(200)
        .send({ completedAt: completion?.completedAt.toISOString() ?? null })
    },
  })
  const bookmarkRoute = lessonRoute + '/bookmark'
  const bookmarkResponses = {
    200: bookmarkSchema,
    401: errorSchema,
    404: errorSchema,
  }

  app.get(
    bookmarkRoute,
    { schema: { params: lessonParams, response: bookmarkResponses } },
    async (request, reply) => {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const { courseSlug, moduleSlug, lessonSlug } = request.params
      const lesson = await repository.getPublishedLesson(
        courseSlug,
        moduleSlug,
        lessonSlug,
        new Date(),
      )
      if (!lesson)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const bookmark = await repository.getBookmark(profile.id, lesson.id)
      return reply.status(200).send({ step: bookmark?.step ?? null })
    },
  )
  app.post(
    bookmarkRoute,
    {
      schema: {
        params: lessonParams,
        body: bookmarkInputSchema,
        response: { ...bookmarkResponses, 400: errorSchema, 403: errorSchema },
      },
    },
    async (request, reply) => {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const { courseSlug, moduleSlug, lessonSlug } = request.params
      const lesson = await repository.getPublishedLesson(
        courseSlug,
        moduleSlug,
        lessonSlug,
        new Date(),
      )
      if (!lesson)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const french = selectText(lesson.translations, 'fr')
      const steps = stepsSchema.parse(french.steps)
      if (request.body.step > steps.length)
        return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      return reply
        .status(200)
        .send(
          await repository.saveBookmark(
            profile.id,
            lesson.id,
            request.body.step,
          ),
        )
    },
  )
  async function exerciseContext(
    params: z.infer<typeof lessonParams>,
    userId: string,
  ) {
    const { courseSlug, moduleSlug, lessonSlug } = params
    const lesson = await repository.getPublishedLesson(
      courseSlug,
      moduleSlug,
      lessonSlug,
      new Date(),
    )
    if (!lesson) return null
    const exercise = await repository.getExercise(lesson.id, userId)
    return { lessonId: lesson.id, exercise }
  }

  const exerciseRoute = lessonRoute + '/exercise'
  app.get(
    exerciseRoute,
    {
      schema: {
        params: lessonParams,
        response: {
          200: exerciseSchema.nullable(),
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const context = await exerciseContext(request.params, profile.id)
      if (!context)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      if (!context.exercise) return reply.status(200).send(null)

      const source = exerciseSourceSchema.parse(context.exercise.source)
      const language = resolveLocale(request.headers['accept-language'])
      const { text, locale } = exerciseText(source, language)
      const previous = context.exercise.results[0]
      const result = previous
        ? evaluate(
            source,
            exerciseAnswerSchema.parse({ selected: previous.selected })
              .selected,
            language,
          )
        : null
      setContentLanguage(reply, [locale])
      return reply
        .status(200)
        .send({ prompt: text.prompt, choices: text.choices, locale, result })
    },
  )

  app.post(
    exerciseRoute,
    {
      schema: {
        params: lessonParams,
        body: exerciseAnswerSchema,
        response: {
          200: exerciseResultSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const context = await exerciseContext(request.params, profile.id)
      if (!context?.exercise)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const source = exerciseSourceSchema.parse(context.exercise.source)
      const language = resolveLocale(request.headers['accept-language'])
      const { selected } = request.body
      const result = evaluate(source, selected, language)
      await repository.saveExerciseResult(
        context.lessonId,
        profile.id,
        selected,
        result.correct,
      )
      setContentLanguage(reply, [exerciseText(source, language).locale])
      return reply.status(200).send(result)
    },
  )
}
