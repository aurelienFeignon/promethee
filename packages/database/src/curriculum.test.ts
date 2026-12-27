import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import type {
  CourseSource,
  ExerciseSource,
  QuizSource,
} from '@promethee/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaClient } from '../generated/prisma/client.js'
import { courseDigest, createDatabase } from './index'

type Lesson = CourseSource['modules'][number]['lessons'][number]

function lesson(slug: string, english = true): Lesson {
  const text = (title: string, step: string) => ({
    title,
    summary: `${title} summary`,
    steps: [{ title: step, instruction: `${step} now.` }],
  })
  return {
    slug,
    minutes: 10,
    translations: {
      fr: text(`Leçon ${slug}`, 'Ouvrir'),
      ...(english ? { en: text(`Lesson ${slug}`, 'Open') } : {}),
    },
  }
}

function course(slug: string, modules: Record<string, Lesson[]>): CourseSource {
  return {
    slug,
    translations: {
      fr: { title: 'Parcours', summary: 'Résumé' },
      en: { title: 'Course', summary: 'Summary' },
    },
    modules: Object.entries(modules).map(([module, lessons]) => ({
      slug: module,
      translations: { fr: { title: `Module ${module}` } },
      lessons,
    })),
  }
}

let folder: string
let database: Awaited<ReturnType<typeof createDatabase>>
let raw: PrismaClient
const curriculum = () => database.curriculum

async function publish(source: CourseSource) {
  const digest = courseDigest(source)
  expect(await curriculum().publish(source, digest)).toEqual({
    sourceDigest: digest,
  })
}

async function outline(slug: string) {
  return raw.course.findUniqueOrThrow({
    where: { slug },
    select: {
      sourceDigest: true,
      modules: {
        orderBy: { position: 'asc' },
        select: {
          slug: true,
          position: true,
          lessons: {
            orderBy: { position: 'asc' },
            select: {
              id: true,
              slug: true,
              position: true,
              translations: {
                orderBy: { locale: 'asc' },
                select: { locale: true, summary: true, steps: true },
              },
            },
          },
        },
      },
    },
  })
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-database-curriculum-'))
  const filename = join(folder, 'test.db')
  const url = pathToFileURL(filename).href
  // Template migrated once by vitest.global-setup.ts.
  await copyFile(process.env.PROMETHEE_TEST_DATABASE!, filename)
  database = await createDatabase(url)
  raw = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
})

afterAll(async () => {
  await database?.close()
  await raw?.$disconnect()
  await rm(folder, { recursive: true, force: true })
})

describe('publish', () => {
  it('creates the course once and keeps the first digest', async () => {
    const source = course('publish', { basics: [lesson('one'), lesson('two')] })
    await publish(source)
    const changed = structuredClone(source)
    changed.translations.fr.title = 'Autre titre'
    expect(await curriculum().publish(changed, courseDigest(changed))).toEqual({
      sourceDigest: courseDigest(source),
    })
    const saved = await outline('publish')
    expect(saved.modules).toMatchObject([
      {
        slug: 'basics',
        position: 0,
        lessons: [
          { slug: 'one', position: 0 },
          { slug: 'two', position: 1 },
        ],
      },
    ])
    expect(saved.modules[0]!.lessons[0]!.translations).toHaveLength(2)
  })
})

describe('extend', () => {
  it('reports a missing course', async () => {
    expect(
      await curriculum().extend(course('extend-missing', { a: [lesson('x')] })),
    ).toBe('missing')
  })

  it('appends lessons and modules while preserving existing lessons', async () => {
    const source = course('extend', {
      first: [lesson('one')],
      second: [lesson('two')],
    })
    await publish(source)
    const before = await outline('extend')
    expect(await curriculum().extend(source)).toBe('unchanged')

    const extended = course('extend', {
      first: [lesson('one'), lesson('one-more', false)],
      second: [lesson('two')],
      third: [lesson('three')],
    })
    expect(await curriculum().extend(extended)).toBe('extended')
    const after = await outline('extend')
    expect(after.sourceDigest).toBe(courseDigest(extended))
    expect(after.modules).toMatchObject([
      {
        slug: 'first',
        position: 0,
        lessons: [
          { id: before.modules[0]!.lessons[0]!.id, slug: 'one', position: 0 },
          { slug: 'one-more', position: 1, translations: [{ locale: 'fr' }] },
        ],
      },
      {
        slug: 'second',
        position: 1,
        lessons: [{ id: before.modules[1]!.lessons[0]!.id, slug: 'two' }],
      },
      { slug: 'third', position: 2, lessons: [{ slug: 'three' }] },
    ])
  })

  it.each([
    ['a removed module', { first: [lesson('one')] }],
    ['a renamed module', { renamed: [lesson('one')], second: [lesson('two')] }],
    ['a removed lesson', { first: [], second: [lesson('two')] }],
    [
      'reordered lessons',
      { first: [lesson('new'), lesson('one')], second: [lesson('two')] },
    ],
    [
      'changed existing text',
      { first: [lesson('one', false)], second: [lesson('two')] },
    ],
  ])('refuses %s without writing', async (_name, modules) => {
    const slug = `extend-conflict-${Math.random().toString(36).slice(2, 8)}`
    await publish(
      course(slug, { first: [lesson('one')], second: [lesson('two')] }),
    )
    const before = await outline(slug)
    expect(await curriculum().extend(course(slug, modules))).toBe('conflict')
    expect(await outline(slug)).toEqual(before)
  })
})

describe('reviseLessons', () => {
  function revised(source: CourseSource) {
    const next = structuredClone(source)
    const target = next.modules[0]!.lessons[0]!.translations
    target.fr.summary = 'Nouveau résumé'
    target.fr.steps[0]!.instruction = 'Nouvelle consigne.'
    return next
  }

  it('reports a missing course', async () => {
    const source = course('revise-missing', { a: [lesson('x')] })
    expect(await curriculum().reviseLessons(revised(source), source)).toBe(
      'missing',
    )
  })

  it('rewrites changed lesson texts in place and records the new digest', async () => {
    const source = course('revise', {
      first: [lesson('one'), lesson('french', false)],
      second: [lesson('two')],
    })
    await publish(source)
    const before = await outline('revise')
    const next = revised(source)

    expect(await curriculum().reviseLessons(next, source)).toBe('revised')
    const after = await outline('revise')
    expect(after.sourceDigest).toBe(courseDigest(next))
    const [first, untouched] = after.modules[0]!.lessons
    expect(first!.id).toBe(before.modules[0]!.lessons[0]!.id)
    expect(first!.translations).toEqual([
      before.modules[0]!.lessons[0]!.translations[0],
      {
        locale: 'fr',
        summary: 'Nouveau résumé',
        steps: [{ title: 'Ouvrir', instruction: 'Nouvelle consigne.' }],
      },
    ])
    expect(untouched).toEqual(before.modules[0]!.lessons[1])
    expect(after.modules[1]).toEqual(before.modules[1])

    expect(await curriculum().reviseLessons(next, source)).toBe('unchanged')
    expect(await curriculum().reviseLessons(source, source)).toBe('conflict')
  })

  it.each([
    [
      'a changed title',
      (source: CourseSource) => {
        source.modules[0]!.lessons[0]!.translations.fr.title = 'Autre'
      },
    ],
    [
      'a changed step title',
      (source: CourseSource) => {
        source.modules[0]!.lessons[0]!.translations.fr.steps[0]!.title = 'Autre'
      },
    ],
    [
      'an added lesson',
      (source: CourseSource) => {
        source.modules[0]!.lessons.push(lesson('extra'))
      },
    ],
    [
      'an added translation',
      (source: CourseSource) => {
        source.modules[0]!.lessons[1] = lesson('french')
      },
    ],
  ])('refuses %s before reading the database', async (_name, change) => {
    const source = course('revise-structure', {
      first: [lesson('one'), lesson('french', false)],
    })
    const next = revised(source)
    change(next)
    expect(await curriculum().reviseLessons(next, source)).toBe('conflict')
  })

  it('refuses a base that is not the published version', async () => {
    const source = course('revise-base', { first: [lesson('one')] })
    await publish(source)
    const base = structuredClone(source)
    base.modules[0]!.lessons[0]!.translations.fr.summary = 'Jamais publié'
    expect(await curriculum().reviseLessons(revised(source), base)).toBe(
      'conflict',
    )
    expect((await outline('revise-base')).sourceDigest).toBe(
      courseDigest(source),
    )
  })

  async function tampered(
    slug: string,
    tamper: (lessonId: string, moduleId: string) => Promise<unknown>,
  ) {
    const source = course(slug, { first: [lesson('one')] })
    await publish(source)
    const saved = await raw.lesson.findFirstOrThrow({
      where: { module: { course: { slug } } },
      select: { id: true, moduleId: true },
    })
    await tamper(saved.id, saved.moduleId)
    const before = await outline(slug)
    expect(await curriculum().reviseLessons(revised(source), source)).toBe(
      'conflict',
    )
    expect(await outline(slug)).toEqual(before)
  }

  it('refuses stored text that drifted from the published source', () =>
    tampered('revise-drift', (lessonId) =>
      raw.lessonTranslation.update({
        where: { lessonId_locale: { lessonId, locale: 'en' } },
        data: { summary: 'Edited by hand' },
      }),
    ))

  it('refuses a stored translation that went missing', () =>
    tampered('revise-missing-text', (lessonId) =>
      raw.lessonTranslation.delete({
        where: { lessonId_locale: { lessonId, locale: 'en' } },
      }),
    ))

  it('refuses a stored lesson whose slug drifted', () =>
    tampered('revise-lesson-slug', (lessonId) =>
      raw.lesson.update({ where: { id: lessonId }, data: { slug: 'other' } }),
    ))

  it('refuses a stored lesson list that drifted', () =>
    tampered('revise-lessons', (_lessonId, moduleId) =>
      raw.lesson.create({
        data: { moduleId, slug: 'ghost', position: 1, minutes: 5 },
      }),
    ))

  it('refuses a stored module that drifted', () =>
    tampered('revise-module', (_lessonId, moduleId) =>
      raw.courseModule.update({
        where: { id: moduleId },
        data: { slug: 'other' },
      }),
    ))

  it('refuses a stored module list that drifted', () =>
    tampered('revise-modules', async (_lessonId, moduleId) => {
      const { courseId } = await raw.courseModule.findUniqueOrThrow({
        where: { id: moduleId },
      })
      await raw.courseModule.create({
        data: { courseId, slug: 'ghost', position: 1 },
      })
    }))
})

describe('audience', () => {
  async function audience(slug: string) {
    return raw.course.findUniqueOrThrow({
      where: { slug },
      select: { minAge: true, maxAge: true },
    })
  }

  it('stores the audience on publication and leaves it empty when absent', async () => {
    const open = course('audience-open', { a: [lesson('x')] })
    await publish({ ...open, audience: { minAge: 10 } })
    expect(await audience('audience-open')).toEqual({
      minAge: 10,
      maxAge: null,
    })
    await publish(course('audience-none', { a: [lesson('x')] }))
    expect(await audience('audience-none')).toEqual({
      minAge: null,
      maxAge: null,
    })
  })

  it('refuses an audience change on extension', async () => {
    const source = {
      ...course('audience-extend', { a: [lesson('x')] }),
      audience: { minAge: 9, maxAge: 12 },
    }
    await publish(source)
    const longer = course('audience-extend', { a: [lesson('x'), lesson('y')] })
    expect(
      await curriculum().extend({
        ...longer,
        audience: { minAge: 10, maxAge: 12 },
      }),
    ).toBe('conflict')
    expect(
      await curriculum().extend({ ...longer, audience: source.audience }),
    ).toBe('extended')
    expect(await audience('audience-extend')).toEqual({
      minAge: 9,
      maxAge: 12,
    })
  })

  it('sets, changes and removes the audience on revision', async () => {
    const source = course('audience-revise', { a: [lesson('x')] })
    await publish(source)
    const set = { ...source, audience: { minAge: 8, maxAge: 11 } }
    expect(await curriculum().reviseLessons(set, source)).toBe('revised')
    expect(await audience('audience-revise')).toEqual({ minAge: 8, maxAge: 11 })
    expect(await outline('audience-revise')).toMatchObject({
      sourceDigest: courseDigest(set),
    })
    expect(await curriculum().reviseLessons(source, set)).toBe('revised')
    expect(await audience('audience-revise')).toEqual({
      minAge: null,
      maxAge: null,
    })
  })
})

describe('publishExercise', () => {
  it('stores the first exercise and returns it on later publications', async () => {
    const source = course('exercise', { first: [lesson('one')] })
    await publish(source)
    const target = await curriculum().getPublishedLesson(
      'exercise',
      'first',
      'one',
      new Date(),
    )
    const text = {
      prompt: 'Question ?',
      choices: { a: 'A', b: 'B', c: 'C' },
      explanation: 'Parce que.',
    }
    const exercise: ExerciseSource = { correct: 'a', fr: text }
    expect(await curriculum().publishExercise(target!.id, exercise)).toEqual({
      source: exercise,
    })
    expect(
      await curriculum().publishExercise(target!.id, {
        ...exercise,
        correct: 'b',
      }),
    ).toEqual({ source: exercise })
  })
})

describe('lesson quizzes', () => {
  const text = (n: number) => ({
    prompt: `Question ${n} ?`,
    choices: { a: 'A', b: 'B', c: 'C' },
    explanation: 'Parce que.',
  })
  const quiz = (correct: 'a' | 'b' = 'a'): QuizSource => ({
    module: 'first',
    lesson: 'one',
    questions: [1, 2, 3].map((n) => ({ correct, fr: text(n), en: text(n) })),
  })

  const gate = (slug: string, userId: string) =>
    curriculum().findLessonGate(slug, 'first', 'one', userId, new Date())

  async function quizLesson(slug: string) {
    await publish(course(slug, { first: [lesson('one')] }))
    const target = await curriculum().findPublishedLessonId(
      slug,
      'first',
      'one',
      new Date(),
    )
    const learner = await database.auth.createAccount({
      email: `${slug}@example.com`,
      displayName: 'Quiz',
      role: 'PARENT',
      passwordHash: 'unused',
    })
    return { lessonId: target!.id, userId: learner.id }
  }

  it('keeps the first quiz unless revised, and the results of a revision', async () => {
    const { lessonId, userId } = await quizLesson('quiz-publish')
    expect(await gate('quiz-publish', userId)).toEqual({
      completions: [],
      quiz: null,
    })
    expect(await curriculum().publishQuiz(lessonId, quiz())).toEqual({
      source: quiz(),
    })
    expect(await curriculum().publishQuiz(lessonId, quiz('b'))).toEqual({
      source: quiz(),
    })
    await curriculum().saveQuizAttempt(
      lessonId,
      userId,
      { answers: ['a', 'a', 'a'] },
      true,
    )
    expect(await curriculum().publishQuiz(lessonId, quiz('b'), true)).toEqual({
      source: quiz('b'),
    })
    expect(await curriculum().getQuiz(lessonId, userId)).toEqual({
      source: quiz('b'),
      results: [{ lastAnswers: ['a', 'a', 'a'], passedAt: expect.any(Date) }],
    })
  })

  it('keeps the first pass through later failed attempts', async () => {
    const { lessonId, userId } = await quizLesson('quiz-attempts')
    await curriculum().publishQuiz(lessonId, quiz())
    expect(await gate('quiz-attempts', userId)).toEqual({
      completions: [],
      quiz: { results: [] },
    })
    await curriculum().saveQuizAttempt(
      lessonId,
      userId,
      { answers: ['a', 'b', 'a'] },
      false,
    )
    expect(await curriculum().getQuiz(lessonId, userId)).toMatchObject({
      results: [{ lastAnswers: ['a', 'b', 'a'], passedAt: null }],
    })
    await curriculum().saveQuizAttempt(
      lessonId,
      userId,
      { answers: ['a', 'a', 'a'] },
      true,
    )
    await curriculum().completeLesson(userId, lessonId)
    const passed = (await gate('quiz-attempts', userId))!.quiz
    expect(await gate('quiz-attempts', userId)).toEqual({
      completions: [{ completedAt: expect.any(Date) }],
      quiz: { results: [{ passedAt: expect.any(Date) }] },
    })
    expect(await gate('missing-course', userId)).toBeNull()
    await curriculum().saveQuizAttempt(
      lessonId,
      userId,
      { answers: ['a', 'a', 'a'] },
      true,
    )
    await curriculum().saveQuizAttempt(
      lessonId,
      userId,
      { answers: ['c', 'c', 'c'] },
      false,
    )
    expect(await curriculum().getQuiz(lessonId, userId)).toMatchObject({
      results: [
        {
          lastAnswers: ['c', 'c', 'c'],
          passedAt: passed!.results[0]!.passedAt,
        },
      ],
    })
  })

  it('keeps both of two first attempts sent at once', async () => {
    const { lessonId, userId } = await quizLesson('quiz-concurrent')
    await curriculum().publishQuiz(lessonId, quiz())
    await Promise.all([
      curriculum().saveQuizAttempt(
        lessonId,
        userId,
        { answers: ['a', 'b', 'a'] },
        false,
      ),
      curriculum().saveQuizAttempt(
        lessonId,
        userId,
        { answers: ['a', 'a', 'a'] },
        true,
      ),
    ])
    expect(await curriculum().getQuiz(lessonId, userId)).toMatchObject({
      results: [{ passedAt: expect.any(Date) }],
    })
  })
})
