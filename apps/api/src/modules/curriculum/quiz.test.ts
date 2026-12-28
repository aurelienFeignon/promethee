import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { courseDigest } from '@promethee/database'
import type { CourseSource, QuizSource } from '@promethee/contracts'
import { createHarness } from '../../test/harness'
import { toActor } from '../access/access'
import { missingPrintLessons } from '../print/lesson'
import { publishRepoCourse } from '../../scripts/repo-course'
import { quizAttemptsPerMinute } from './routes'

/**
 * The quiz of a lesson (ADR 0006, « Précisions des quiz », amended on
 * 28/12): read without its right choices, corrected by the API, passed
 * once with all three right in one attempt. Only the quiz of a lesson that
 * opens a tool gates it.
 */
let harness: Awaited<ReturnType<typeof createHarness>>

const question = (n: number, correct: 'a' | 'b' | 'c') => ({
  correct,
  fr: {
    prompt: `Question ${n} ?`,
    choices: { a: `A${n}`, b: `B${n}`, c: `C${n}` },
    explanation: `Explication ${n}.`,
  },
  en: {
    prompt: `Question ${n}?`,
    choices: { a: `A${n} en`, b: `B${n} en`, c: `C${n} en` },
    explanation: `Explanation ${n}.`,
  },
})
const quiz: QuizSource = {
  module: 'basics',
  lesson: 'first',
  questions: [question(1, 'a'), question(2, 'b'), question(3, 'c')],
}
const lesson = (slug: string) => ({
  slug,
  minutes: 5,
  translations: {
    fr: {
      title: 'Leçon',
      summary: 'Résumé',
      steps: [{ title: 'Étape', instruction: 'Faire.' }],
    },
  },
})
const source: CourseSource = {
  slug: 'quizzes',
  translations: { fr: { title: 'Quiz', summary: 'Résumé' } },
  modules: [
    {
      slug: 'basics',
      translations: { fr: { title: 'Bases' } },
      lessons: [lesson('first'), lesson('plain')],
    },
  ],
}
const url = '/paths/quizzes/modules/basics/lessons/first/quiz'

beforeAll(async () => {
  harness = await createHarness((database) => ({
    curriculum: database.curriculum,
  }))
  await harness.database.curriculum.publish(source, courseDigest(source))
  const target = await harness.database.curriculum.findPublishedLessonId(
    'quizzes',
    'basics',
    'first',
    new Date(),
  )
  await harness.database.curriculum.publishQuiz(target!.id, quiz)
})

afterAll(() => harness?.close())

const read = (cookie: string, language = 'fr') =>
  harness.send('GET', url, { cookie, headers: { 'accept-language': language } })
const attempt = (cookie: string, answers: string[], language = 'fr') =>
  harness.send('POST', url + '/attempts', {
    cookie,
    payload: { answers },
    headers: { 'accept-language': language },
  })

describe('GET …/quiz', () => {
  it('reads the questions without their right choices', async () => {
    const { cookie } = await harness.signIn('CHILD')
    const response = await read(cookie, 'en')
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-language']).toBe('en')
    expect(response.json()).toEqual({
      locale: 'en',
      questions: [1, 2, 3].map((n) => ({
        prompt: `Question ${n}?`,
        choices: { a: `A${n} en`, b: `B${n} en`, c: `C${n} en` },
      })),
      // A lesson of no tool: its quiz only checks understanding.
      opensTool: false,
      passed: false,
      attempt: null,
    })
    expect(response.body).not.toContain('correct')
    expect(response.body).not.toContain('Explanation')
  })

  it('answers null for a lesson without quiz, 404 for an unknown lesson', async () => {
    const { cookie } = await harness.signIn('CHILD')
    const plain = await harness.send(
      'GET',
      '/paths/quizzes/modules/basics/lessons/plain/quiz',
      { cookie },
    )
    expect(plain.statusCode).toBe(200)
    expect(plain.json()).toBeNull()
    const unknown = await harness.send(
      'GET',
      '/paths/quizzes/modules/basics/lessons/missing/quiz',
      { cookie },
    )
    expect(unknown.statusCode).toBe(404)
    expect(unknown.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })
})

describe('POST …/quiz/attempts', () => {
  it('gives neither points nor badges for the quiz of a lesson of no tool', async () => {
    const { cookie } = await harness.signIn('CHILD')
    const rewards = () => harness.send('GET', '/me/rewards', { cookie })
    const first = await rewards()
    expect(first.statusCode).toBe(200)
    const before = first.json()
    expect((await attempt(cookie, ['a', 'b', 'c'])).json().passed).toBe(true)
    expect((await read(cookie)).json()).toMatchObject({
      opensTool: false,
      passed: true,
    })
    const after = await rewards()
    expect(after.statusCode).toBe(200)
    expect(after.json()).toEqual(before)
  })

  it('corrects an attempt, explains only the wrong answers, keeps the last one', async () => {
    const { cookie } = await harness.signIn('CHILD')
    const failed = await attempt(cookie, ['a', 'c', 'a'])
    expect(failed.statusCode).toBe(200)
    expect(failed.headers['content-language']).toBe('fr')
    expect(failed.json()).toEqual({
      answers: ['a', 'c', 'a'],
      passed: false,
      questions: [
        { correct: true },
        { correct: false, explanation: 'Explication 2.' },
        { correct: false, explanation: 'Explication 3.' },
      ],
    })
    // The right choice of a question is never sent.
    expect(failed.body).not.toMatch(/"b"|"c"\]/)
    expect((await read(cookie)).json()).toMatchObject({
      passed: false,
      attempt: failed.json(),
    })

    const passed = await attempt(cookie, ['a', 'b', 'c'], 'en')
    expect(passed.json()).toEqual({
      answers: ['a', 'b', 'c'],
      passed: true,
      questions: [{ correct: true }, { correct: true }, { correct: true }],
    })
    // A later failure shows its corrections; the quiz stays passed.
    await attempt(cookie, ['b', 'b', 'c'])
    expect((await read(cookie, 'en')).json()).toMatchObject({
      passed: true,
      attempt: {
        answers: ['b', 'b', 'c'],
        passed: false,
        questions: [
          { correct: false, explanation: 'Explanation 1.' },
          { correct: true },
          { correct: true },
        ],
      },
    })
  })

  it('keeps the attempts of each account apart', async () => {
    const first = await harness.signIn('CHILD')
    const second = await harness.signIn('CHILD')
    await attempt(first.cookie, ['a', 'b', 'c'])
    expect((await read(second.cookie)).json()).toMatchObject({
      passed: false,
      attempt: null,
    })
  })

  it.each([
    ['two answers', ['a', 'b']],
    ['four answers', ['a', 'b', 'c', 'a']],
    ['an unknown choice', ['a', 'b', 'd']],
  ])('refuses %s', async (_name, answers) => {
    const { cookie } = await harness.signIn('CHILD')
    const response = await attempt(cookie, answers)
    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      error: { code: 'INVALID_REQUEST' },
    })
  })

  it('answers 404 for a lesson without quiz', async () => {
    const { cookie } = await harness.signIn('CHILD')
    const response = await harness.send(
      'POST',
      '/paths/quizzes/modules/basics/lessons/plain/quiz/attempts',
      { cookie, payload: { answers: ['a', 'a', 'a'] } },
    )
    expect(response.statusCode).toBe(404)
  })

  it(`limits an account to ${quizAttemptsPerMinute} attempts a minute`, async () => {
    const { cookie } = await harness.signIn('CHILD')
    for (let count = 0; count < quizAttemptsPerMinute; count++)
      expect((await attempt(cookie, ['a', 'a', 'a'])).statusCode).toBe(200)
    const refused = await attempt(cookie, ['a', 'b', 'c'])
    expect(refused.statusCode).toBe(429)
    expect(refused.json()).toEqual({ error: { code: 'TOO_MANY_ATTEMPTS' } })
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0)
    // Another account still tries.
    const other = await harness.signIn('CHILD')
    expect((await attempt(other.cookie, ['a', 'a', 'a'])).statusCode).toBe(200)
  })
})

describe('the lessons first of a tool', () => {
  it('counts a lesson with a published quiz once completed and passed', async () => {
    const curriculum = harness.database.curriculum
    for (const course of ['my-first-print', '3d-printer-start'])
      await publishRepoCourse(curriculum, `content/${course}/course.json`)
    const child = await harness.signIn('CHILD')
    const actor = toActor({
      id: child.id,
      role: 'CHILD',
      status: 'ACTIVE',
      isOperator: false,
      householdId: 'household',
      guardians: [],
      wards: [],
      privileges: [],
    })
    const id = async (course: string, module: string, slug: string) =>
      (await curriculum.findPublishedLessonId(
        course,
        module,
        slug,
        new Date(),
      ))!.id
    // Two lessons without quiz: their completion is enough.
    for (const [module, slug] of [
      ['prepare-workshop', 'workshop-rules'],
      ['first-print', 'print-preloaded-model'],
    ] as const)
      await curriculum.completeLesson(
        child.id,
        await id('3d-printer-start', module, slug),
      )
    const slicing = await id(
      '3d-printer-start',
      'my-own-print',
      'slice-calibration-cube',
    )
    await curriculum.completeLesson(child.id, slicing)
    expect(await missingPrintLessons(curriculum, actor)).toBeNull()

    // Its quiz published, the slicing lesson waits for it.
    await curriculum.publishQuiz(slicing, {
      ...quiz,
      module: 'my-own-print',
      lesson: 'slice-calibration-cube',
    })
    const required = {
      missing: ['slicing'],
      path: '/paths/3d-printer-start/modules/my-own-print/lessons/slice-calibration-cube',
    }
    expect(await missingPrintLessons(curriculum, actor)).toEqual(required)
    const read = await harness.send('GET', required.path + '/quiz', {
      cookie: child.cookie,
    })
    expect(read.json()).toMatchObject({ opensTool: true, passed: false })
    const quizUrl = required.path + '/quiz/attempts'
    const send = (answers: string[]) =>
      harness.send('POST', quizUrl, {
        cookie: child.cookie,
        payload: { answers },
      })
    expect((await send(['a', 'b', 'b'])).json().passed).toBe(false)
    expect(await missingPrintLessons(curriculum, actor)).toEqual(required)
    expect((await send(['a', 'b', 'c'])).json().passed).toBe(true)
    expect(await missingPrintLessons(curriculum, actor)).toBeNull()
  })
})
