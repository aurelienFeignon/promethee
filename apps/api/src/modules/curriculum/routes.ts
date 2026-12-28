import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  circuitLessonPaths,
  lessonPath,
  printLessonPaths,
  catalogSchema,
  skillsSchema,
  practicalReviewInputSchema,
  practicalReviewSchema,
  practicalCandidatesSchema,
  exerciseSchema,
  exerciseAnswerSchema,
  exerciseResultSchema,
  exerciseSourceSchema,
  quizSchema,
  quizAnswersSchema,
  quizAttemptSchema,
  quizSourceSchema,
  historySchema,
  historyQuerySchema,
  completionSchema,
  rewardsSchema,
  bookmarkSchema,
  bookmarkInputSchema,
  courseSchema,
  lessonSchema,
  slugSchema,
  stepTextsSchema,
  errorSchema,
  realizationInputSchema,
  realizationSchema,
  learningProgressSchema,
  learningResumeSchema,
} from '@promethee/contracts'
import type {
  ContentLocale,
  ExerciseChoice,
  ExerciseSource,
  Profile,
  QuizAnswers,
  QuizAttempt,
  QuizSource,
} from '@promethee/contracts'
import type { CurriculumRepository } from '@promethee/database'
import { resolveLocale } from '@promethee/i18n/locales'
import { learningRewards } from './rewards.js'
import { readCatalog, readCourse, readLesson, selectText } from './read.js'
import { findResume, summarizeProgress } from './progress.js'
import { serializeAttachedArtifact } from '../artifacts/serialize.js'
import { createAttemptLimiter, refuseAttempt } from '../auth/attempts.js'

/** Attempts at the quizzes an account may send per minute (429 past it). */
export const quizAttemptsPerMinute = 30

function serializeRealization(
  realization: Parameters<typeof serializeAttachedArtifact>[0] | null,
) {
  return {
    realization: realization ? serializeAttachedArtifact(realization) : null,
  }
}

interface Options {
  repository: CurriculumRepository
  /** Profile the access hook authenticated for the request. */
  profileOf: (request: FastifyRequest) => Profile
  /**
   * Children an adult may review: those linked to it, every child for the
   * operator (null).
   */
  reviewableChildren: (profile: Profile) => Promise<string[] | null>
}

const lessonParams = z.object({
  courseSlug: slugSchema,
  moduleSlug: slugSchema,
  lessonSlug: slugSchema,
})
const firstSketch = {
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
} as const
type LessonParams = z.infer<typeof lessonParams>
/** The lessons whose quiz gates a tool: the print slip and the check. */
const toolLessonPaths = new Set([...printLessonPaths, ...circuitLessonPaths])
const lessonRoute = '/paths/:courseSlug/modules/:moduleSlug/lessons/:lessonSlug'

/** Bookmarks are checked against the French steps, the reference text. */
function frenchStepCount(translations: { locale: string; steps: unknown }[]) {
  return stepTextsSchema.parse(selectText(translations, 'fr').steps).length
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

/**
 * Corrects an attempt in `locale`: each question right, or to review with
 * its explanation. The right choice of a question is never given.
 */
function correctQuiz(
  source: QuizSource,
  { answers }: QuizAnswers,
  locale: ContentLocale,
): QuizAttempt {
  const questions = source.questions.map((question, index) =>
    answers[index] === question.correct
      ? { correct: true as const }
      : { correct: false as const, explanation: question[locale].explanation },
  )
  return {
    answers,
    passed: questions.every(({ correct }) => correct),
    questions,
  }
}

function setContentLanguage(reply: FastifyReply, locales: ContentLocale[]) {
  if (locales.length)
    reply.header('Content-Language', [...new Set(locales)].join(', '))
}

export const curriculumRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, profileOf, reviewableChildren },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('Vary', 'Accept-Language')
  })

  function publishedLesson(params: LessonParams) {
    return repository.getPublishedLesson(
      params.courseSlug,
      params.moduleSlug,
      params.lessonSlug,
      new Date(),
    )
  }
  async function publishedLessonId(params: LessonParams) {
    const lesson = await repository.findPublishedLessonId(
      params.courseSlug,
      params.moduleSlug,
      params.lessonSlug,
      new Date(),
    )
    return lesson?.id ?? null
  }
  const getFirstSketch = () => publishedLesson(firstSketch)

  const reviewRoute = '/skills/first-sketch/practical-reviews'
  app.get(
    reviewRoute,
    {
      schema: {
        response: {
          200: practicalCandidatesSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const reviewer = profileOf(request)
      const lesson = await getFirstSketch()
      if (!lesson) return reply.status(200).send([])
      const candidates = await repository.listPracticalCandidates(
        lesson.id,
        await reviewableChildren(reviewer),
      )
      return reply.status(200).send(
        candidates.map(({ id, displayName, practicalReviews }) => ({
          id,
          displayName,
          reviewedAt: practicalReviews[0]?.reviewedAt.toISOString() ?? null,
          masteredAt: practicalReviews[0]?.masteredAt?.toISOString() ?? null,
        })),
      )
    },
  )

  app.post(
    reviewRoute + '/:learnerId',
    {
      bodyLimit: 1024,
      schema: {
        params: z.object({ learnerId: z.uuid() }),
        body: practicalReviewInputSchema,
        response: {
          200: practicalReviewSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const reviewer = profileOf(request)
      const { learnerId } = request.params
      const children = await reviewableChildren(reviewer)
      if (children && !children.includes(learnerId))
        return reply.status(403).send({ error: { code: 'FORBIDDEN' } })
      const lesson = await getFirstSketch()
      if (!lesson)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const review = await repository.reviewPracticalWork(
        learnerId,
        lesson.id,
        reviewer.id,
        request.body.stage,
      )
      if (!review)
        return reply.status(403).send({ error: { code: 'FORBIDDEN' } })
      return reply.status(200).send({
        reviewedAt: review.reviewedAt.toISOString(),
        masteredAt: review.masteredAt?.toISOString() ?? null,
      })
    },
  )

  app.get(
    '/me/skills',
    { schema: { response: { 200: skillsSchema, 401: errorSchema } } },
    async (request, reply) => {
      const profile = profileOf(request)
      const lesson = await getFirstSketch()
      if (!lesson) return reply.status(200).send([])
      const [completion, exercise, review] = await Promise.all([
        repository.getCompletion(profile.id, lesson.id),
        repository.getExercise(lesson.id, profile.id),
        repository.getPracticalReview(profile.id, lesson.id),
      ])
      const exercisePassedAt = exercise?.results[0]?.firstCorrectAt ?? null
      let level:
        | 'NOT_STARTED'
        | 'DISCOVERY'
        | 'GUIDED_PRACTICE'
        | 'AUTONOMY'
        | 'MASTERY' = 'NOT_STARTED'
      if (completion) level = 'DISCOVERY'
      if (completion && exercisePassedAt) {
        level = 'GUIDED_PRACTICE'
        if (review) level = review.masteredAt ? 'MASTERY' : 'AUTONOMY'
      }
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
          reviewedAt: review?.reviewedAt.toISOString() ?? null,
          masteredAt: review?.masteredAt?.toISOString() ?? null,
          evidence: { ...firstSketch, title, locale },
        },
      ])
    },
  )

  app.get(
    '/me/rewards',
    { schema: { response: { 200: rewardsSchema, 401: errorSchema } } },
    async (request) => {
      const profile = profileOf(request)
      return learningRewards(
        await repository.listRewardCompletions(profile.id, new Date()),
      )
    },
  )

  app.get(
    '/me/progress',
    { schema: { response: { 200: learningProgressSchema, 401: errorSchema } } },
    async (request) => {
      const profile = profileOf(request)
      return summarizeProgress(
        await repository.listProgress(profile.id, new Date()),
      )
    },
  )

  app.get(
    '/me/resume',
    { schema: { response: { 200: learningResumeSchema, 401: errorSchema } } },
    async (request, reply) => {
      const profile = profileOf(request)
      const target = findResume(
        await repository.listProgress(profile.id, new Date()),
      )
      if (!target) return { resume: null }
      const lesson = await repository.getResumeLesson(target.lessonId)
      if (!lesson) return { resume: null }
      const language = resolveLocale(request.headers['accept-language'])
      const text = selectText(lesson.translations, language)
      const moduleText = selectText(lesson.module.translations, language)
      const courseText = selectText(lesson.module.course.translations, language)
      const stepCount = frenchStepCount(lesson.translations)
      setContentLanguage(reply, [
        text.locale,
        moduleText.locale,
        courseText.locale,
      ])
      return {
        resume: {
          // The bookmark never points past the last step.
          step: target.step && Math.min(target.step, stepCount),
          course: {
            slug: lesson.module.course.slug,
            title: courseText.title,
            locale: courseText.locale,
          },
          module: {
            slug: lesson.module.slug,
            title: moduleText.title,
            locale: moduleText.locale,
          },
          lesson: {
            slug: lesson.slug,
            title: text.title,
            locale: text.locale,
            minutes: lesson.minutes,
            stepCount,
          },
        },
      }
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
      const profile = profileOf(request)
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
            realization: lesson.realizations[0]?.artifact.filename ?? null,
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
      const catalog = await readCatalog(
        repository,
        resolveLocale(request.headers['accept-language']),
      )
      setContentLanguage(reply, catalog.locales)
      return reply.status(200).send(catalog.value)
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
      const course = await readCourse(
        repository,
        request.params.courseSlug,
        resolveLocale(request.headers['accept-language']),
      )
      if (!course)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      setContentLanguage(reply, course.locales)
      return reply.status(200).send(course.value)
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
      const lesson = await readLesson(
        repository,
        request.params,
        resolveLocale(request.headers['accept-language']),
      )
      if (!lesson)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      setContentLanguage(reply, lesson.locales)
      return reply.status(200).send(lesson.value)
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
      const profile = profileOf(request)
      const lessonId = await publishedLessonId(request.params)
      if (!lessonId)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const completion = await (request.method === 'POST'
        ? repository.completeLesson(profile.id, lessonId)
        : repository.getCompletion(profile.id, lessonId))
      return reply
        .status(200)
        .send({ completedAt: completion?.completedAt.toISOString() ?? null })
    },
  })
  const realizationRoute = lessonRoute + '/realization'
  app.get(
    realizationRoute,
    {
      schema: {
        params: lessonParams,
        response: {
          200: realizationSchema,
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const userId = profileOf(request).id
      const lessonId = await publishedLessonId(request.params)
      if (!lessonId)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply
        .status(200)
        .send(
          serializeRealization(
            await repository.getRealization(userId, lessonId),
          ),
        )
    },
  )

  app.put(
    realizationRoute,
    {
      bodyLimit: 1024,
      schema: {
        params: lessonParams,
        body: realizationInputSchema,
        response: {
          200: realizationSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const userId = profileOf(request).id
      const lessonId = await publishedLessonId(request.params)
      if (!lessonId)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const result = await repository.saveRealization(
        userId,
        lessonId,
        request.body.artifactId,
      )
      if (result.reason)
        return reply
          .status(result.reason === 'NOT_FOUND' ? 404 : 403)
          .send({ error: { code: result.reason } })
      return reply.status(200).send(serializeRealization(result.realization))
    },
  )

  app.delete(
    realizationRoute,
    {
      schema: {
        params: lessonParams,
        response: {
          204: z.undefined(),
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const userId = profileOf(request).id
      const lessonId = await publishedLessonId(request.params)
      if (!lessonId)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      await repository.removeRealization(userId, lessonId)
      return reply.status(204).send()
    },
  )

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
      const profile = profileOf(request)
      const lessonId = await publishedLessonId(request.params)
      if (!lessonId)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const bookmark = await repository.getBookmark(profile.id, lessonId)
      return reply.status(200).send({
        step: bookmark?.step ?? null,
        furthestStep: bookmark?.furthestStep ?? null,
      })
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
      const profile = profileOf(request)
      const lesson = await publishedLesson(request.params)
      if (!lesson)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      if (request.body.step > frenchStepCount(lesson.translations))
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
  async function exerciseContext(params: LessonParams, userId: string) {
    const lessonId = await publishedLessonId(params)
    if (!lessonId) return null
    const exercise = await repository.getExercise(lessonId, userId)
    return { lessonId, exercise }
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
      const profile = profileOf(request)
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
      const profile = profileOf(request)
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

  // The quiz of a lesson (ADR 0006, « Précisions des quiz », amended on
  // 28/12): corrected here, never by the page; English is always there.
  // Only the quiz of a lesson that opens a tool gates it (`opensTool`).
  async function quizContext(params: LessonParams, userId: string) {
    const lessonId = await publishedLessonId(params)
    if (!lessonId) return null
    const quiz = await repository.getQuiz(lessonId, userId)
    return { lessonId, quiz }
  }
  const attempts = createAttemptLimiter({
    limit: quizAttemptsPerMinute,
    windowMs: 60_000,
  })

  const quizRoute = lessonRoute + '/quiz'
  app.get(
    quizRoute,
    {
      schema: {
        params: lessonParams,
        response: {
          200: quizSchema.nullable(),
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = profileOf(request)
      const context = await quizContext(request.params, profile.id)
      if (!context)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      if (!context.quiz) return reply.status(200).send(null)
      const source = quizSourceSchema.parse(context.quiz.source)
      const locale = resolveLocale(request.headers['accept-language'])
      const previous = context.quiz.results[0]
      setContentLanguage(reply, [locale])
      return reply.status(200).send({
        locale,
        questions: source.questions.map((question) => ({
          prompt: question[locale].prompt,
          choices: question[locale].choices,
        })),
        opensTool: toolLessonPaths.has(lessonPath(request.params)),
        passed: Boolean(previous?.passedAt),
        attempt: previous
          ? correctQuiz(
              source,
              quizAnswersSchema.parse({ answers: previous.lastAnswers }),
              locale,
            )
          : null,
      })
    },
  )

  app.post(
    quizRoute + '/attempts',
    {
      bodyLimit: 1024,
      schema: {
        params: lessonParams,
        body: quizAnswersSchema,
        response: {
          200: quizAttemptSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          429: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = profileOf(request)
      const attempt = attempts.take(profile.id)
      if (!attempt.allowed) return refuseAttempt(reply, attempt)
      const context = await quizContext(request.params, profile.id)
      if (!context?.quiz)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const source = quizSourceSchema.parse(context.quiz.source)
      const locale = resolveLocale(request.headers['accept-language'])
      const result = correctQuiz(source, request.body, locale)
      await repository.saveQuizAttempt(
        context.lessonId,
        profile.id,
        request.body,
        result.passed,
      )
      setContentLanguage(reply, [locale])
      return reply.status(200).send(result)
    },
  )
}
