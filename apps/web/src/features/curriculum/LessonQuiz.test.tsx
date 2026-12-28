// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LessonQuiz } from './LessonQuiz'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { lessonApi, quiz } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const props = {
  userId: learner.id,
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
  completed: false,
}
const failed = {
  answers: ['a', 'a', 'c'],
  passed: false,
  questions: [
    { correct: true },
    { correct: false, explanation: 'On sort de la pièce et on prévient.' },
    { correct: true },
  ],
}
const passed = {
  answers: ['a', 'b', 'c'],
  passed: true,
  questions: [{ correct: true }, { correct: true }, { correct: true }],
}

const question = (name: string) => screen.getByRole('radiogroup', { name })
const choose = (group: string, answer: string) =>
  userEvent.click(within(question(group)).getByRole('radio', { name: answer }))

it('renders nothing when the lesson has no quiz', async () => {
  mockApi({ [`GET ${lessonApi}/quiz`]: { body: null } })
  const { container } = await renderWithProviders(<LessonQuiz {...props} />)
  expect(screen.getByRole('status').textContent).toBe('Chargement du quiz…')
  await vi.waitFor(() => expect(container.textContent).toBe(''))
})

it('corrects each question, explains the wrong ones, and lets the child try again', async () => {
  const sent = deferred<void>()
  let last: typeof failed | typeof passed | null = null
  const api = mockApi({
    [`GET ${lessonApi}/quiz`]: () => ({
      body: { ...quiz, passed: last === passed, attempt: last },
    }),
    [`POST ${lessonApi}/quiz/attempts`]: async ({ body }) => {
      await sent.promise
      const { answers } = body as { answers: string[] }
      last = answers[1] === 'b' ? passed : failed
      return { body: last }
    },
  })
  await renderWithProviders(<LessonQuiz {...props} />)
  await screen.findByRole('radiogroup', { name: 'Qui lance l’impression ?' })
  const check = screen.getByRole('button', { name: 'Vérifier mes réponses' })
  // Every question answered first, as the help says.
  expect(check).toHaveProperty('disabled', true)
  expect(check.getAttribute('aria-describedby')).toBeTruthy()
  expect(
    screen.getByText('Choisis une réponse à chacune des trois questions.'),
  ).toBeTruthy()
  await choose('Qui lance l’impression ?', 'L’adulte')
  await choose('Que fait-on si ça sent le brûlé ?', 'On attend la fin')
  expect(check).toHaveProperty('disabled', true)
  await choose('Quelle hauteur de couche ?', '0,20 mm')
  expect(check).toHaveProperty('disabled', false)
  await userEvent.click(check)
  expect(screen.getByRole('button', { name: 'Vérification…' })).toHaveProperty(
    'disabled',
    true,
  )
  sent.resolve()

  const status = await screen.findByRole('status')
  expect(status.textContent).toBe(
    'Pas tout à fait. Lis l’explication des questions à revoir, puis réessaie.',
  )
  await vi.waitFor(() => expect(document.activeElement).toBe(status))
  const notes = screen.getAllByRole('note').map((note) => note.textContent)
  expect(notes).toEqual([
    'Juste',
    'À revoirOn sort de la pièce et on prévient.',
    'Juste',
  ])
  // No score: neither a count of right answers nor a percentage.
  expect(document.body.textContent).not.toMatch(/\d\s*\/\s*3|%/)
  expect(screen.getAllByText('À revoir')).toHaveLength(2)
  expect(
    within(question('Qui lance l’impression ?')).getByRole('radio', {
      name: 'L’adulte',
    }),
  ).toHaveProperty('disabled', true)

  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  const first = within(question('Qui lance l’impression ?')).getByRole(
    'radio',
    { name: 'L’adulte' },
  )
  await vi.waitFor(() => expect(document.activeElement).toBe(first))
  expect(first).toHaveProperty('checked', false)
  expect(screen.queryAllByRole('note')).toEqual([])
  await choose('Qui lance l’impression ?', 'L’adulte')
  await choose(
    'Que fait-on si ça sent le brûlé ?',
    'On sort et on prévient l’adulte',
  )
  await choose('Quelle hauteur de couche ?', '0,20 mm')
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier mes réponses' }),
  )
  expect((await screen.findByRole('status')).textContent).toBe(
    'Quiz réussi ! Termine aussi la leçon pour qu’elle compte pour l’outil qui en dépend.',
  )
  expect(screen.getByText('Réussi')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
  expect(
    api.calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
  ).toEqual([{ answers: ['a', 'a', 'c'] }, { answers: ['a', 'b', 'c'] }])
})

it('restores the last attempt, passed, of a completed lesson', async () => {
  mockApi({
    [`GET ${lessonApi}/quiz`]: {
      body: { ...quiz, passed: true, attempt: passed },
    },
  })
  await renderWithProviders(<LessonQuiz {...props} completed />)
  expect(
    (
      await screen.findByText(
        'Quiz réussi ! Cette leçon compte maintenant pour l’outil qui en dépend.',
      )
    ).closest('[role="status"]'),
  ).toBeTruthy()
  expect(
    within(question('Quelle hauteur de couche ?')).getByRole('radio', {
      name: '0,20 mm',
    }),
  ).toHaveProperty('checked', true)
  expect(screen.getByText('Réussi')).toBeTruthy()
})

it.each([
  [
    'fr',
    'Trois questions sur ce que tu viens d’apprendre. Réponds juste aux trois en une fois. Prends ton temps : tu peux réessayer autant de fois que tu veux.',
    'Quiz réussi !',
  ],
  [
    'en',
    'Three questions on what you just learned. Get all three right in one go. Take your time: you can try again as many times as you like.',
    'Quiz passed!',
  ],
] as const)(
  'names no tool for a lesson that opens none (%s)',
  async (language, intro, done) => {
    mockApi({
      [`GET ${lessonApi}/quiz`]: {
        body: {
          ...quiz,
          locale: language,
          opensTool: false,
          passed: true,
          attempt: passed,
        },
      },
    })
    // Completed or not, the lesson waits for nothing more.
    for (const completed of [false, true]) {
      await renderWithProviders(
        <LessonQuiz {...props} completed={completed} />,
        { language },
      )
      expect(await screen.findByText(intro)).toBeTruthy()
      const summary = screen.getByRole('status')
      expect(summary.textContent).toBe(done)
      expect(document.body.textContent).not.toMatch(/outil|tool/i)
      cleanup()
    }
  },
)

it('speaks English', async () => {
  mockApi({
    [`GET ${lessonApi}/quiz`]: {
      body: {
        ...quiz,
        locale: 'en',
        attempt: {
          ...failed,
          questions: [
            { correct: true },
            { correct: false, explanation: 'Leave and tell the adult.' },
            { correct: true },
          ],
        },
      },
    },
  })
  await renderWithProviders(<LessonQuiz {...props} />, { language: 'en' })
  expect(
    (
      await screen.findByText(
        'Not quite. Read the explanation of the questions to review, then try again.',
      )
    ).closest('[role="status"]'),
  ).toBeTruthy()
  expect(screen.getAllByText('To review')).toHaveLength(2)
  expect(
    screen.getByText('Leave and tell the adult.').getAttribute('lang'),
  ).toBe('en')
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
})

it('sends the same answers again after a failed check', async () => {
  let attempts = 0
  const api = mockApi({
    [`GET ${lessonApi}/quiz`]: () => ({
      body: { ...quiz, attempt: attempts > 1 ? failed : null },
    }),
    [`POST ${lessonApi}/quiz/attempts`]: () =>
      ++attempts === 1 ? apiError('INTERNAL_ERROR') : { body: failed },
  })
  await renderWithProviders(<LessonQuiz {...props} />)
  await screen.findByRole('radiogroup', { name: 'Qui lance l’impression ?' })
  await choose('Qui lance l’impression ?', 'L’adulte')
  await choose('Que fait-on si ça sent le brûlé ?', 'On attend la fin')
  await choose('Quelle hauteur de couche ?', '0,20 mm')
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier mes réponses' }),
  )
  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect((await screen.findByRole('status')).textContent).toContain(
    'Pas tout à fait',
  )
  expect(
    api.calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
  ).toEqual([{ answers: ['a', 'a', 'c'] }, { answers: ['a', 'a', 'c'] }])
})

it('reloads the quiz after a failure', async () => {
  let attempts = 0
  mockApi({
    [`GET ${lessonApi}/quiz`]: () =>
      ++attempts === 1 ? apiError('FORBIDDEN', 403) : { body: quiz },
  })
  await renderWithProviders(<LessonQuiz {...props} />)
  expect(await screen.findByText('Cet accès est refusé.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('radiogroup', {
      name: 'Quelle hauteur de couche ?',
    }),
  ).toBeTruthy()
})

it('stays passed when the last attempt, corrected again, is wrong', async () => {
  // A revised quiz corrects the last answers again: passed once, passed.
  mockApi({
    [`GET ${lessonApi}/quiz`]: {
      body: { ...quiz, passed: true, attempt: failed },
    },
  })
  await renderWithProviders(<LessonQuiz {...props} completed />)
  expect(
    (
      await screen.findByText(
        'Quiz réussi ! Cette leçon compte maintenant pour l’outil qui en dépend.',
      )
    ).closest('[role="status"]'),
  ).toBeTruthy()
  expect(screen.getByText('Réussi')).toBeTruthy()
  expect(screen.queryByText(/Pas tout à fait/)).toBeNull()
})

it('shows the last attempt in the language chosen', async () => {
  const explained = (language: string) => ({
    ...failed,
    questions: [
      { correct: true },
      { correct: false, explanation: `Explication ${language}.` },
      { correct: true },
    ],
  })
  const api = mockApi({})
  // The language goes in the header, not the address: read it there.
  api.fetchMock.mockImplementation(async (_input, init) => {
    const language = new Headers(init?.headers).get('accept-language')
    return Response.json({
      ...quiz,
      locale: language === 'en' ? 'en' : 'fr',
      attempt: explained(language ?? ''),
    })
  })
  const { i18n } = await renderWithProviders(<LessonQuiz {...props} />)
  expect(await screen.findByText('Explication fr.')).toBeTruthy()
  await i18n.changeLanguage('en')
  expect(await screen.findByText('Explication en.')).toBeTruthy()
  expect(screen.queryByText('Explication fr.')).toBeNull()
})
