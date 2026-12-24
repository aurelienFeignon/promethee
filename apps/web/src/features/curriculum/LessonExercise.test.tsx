// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LessonExercise } from './LessonExercise'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { exercise, lessonApi } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const props = {
  userId: learner.id,
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
}
const results = {
  a: { selected: 'a', correct: true, explanation: 'XY est le plan de base.' },
  b: { selected: 'b', correct: false, explanation: 'XZ est vertical.' },
} as const

it('renders nothing when the lesson has no exercise', async () => {
  mockApi({ [`GET ${lessonApi}/exercise`]: { body: null } })
  const { container } = await renderWithProviders(<LessonExercise {...props} />)
  expect(screen.getByRole('status').textContent).toBe(
    'Chargement de l’exercice…',
  )
  await vi.waitFor(() => expect(container.textContent).toBe(''))
})

it('checks answers and explains the result', async () => {
  let result: (typeof results)[keyof typeof results] | null = null
  const saved = deferred<void>()
  const api = mockApi({
    [`GET ${lessonApi}/exercise`]: () => ({ body: { ...exercise, result } }),
    [`POST ${lessonApi}/exercise`]: async ({ body }) => {
      await saved.promise
      result = results[(body as { selected: 'a' | 'b' }).selected]
      return { body: result }
    },
  })
  const { client } = await renderWithProviders(<LessonExercise {...props} />)
  client.setQueryData(['learning-progress', learner.id], { courses: [] })
  client.setQueryData(['learning-resume', learner.id, 'fr'], { resume: null })

  const group = await screen.findByRole('radiogroup', {
    name: 'Quel plan choisir pour la première esquisse ?',
  })
  expect(group).toBeTruthy()
  const check = screen.getByRole('button', { name: 'Vérifier ma réponse' })
  expect(check).toHaveProperty('disabled', true)
  expect(screen.queryByText('À revoir')).toBeNull()
  expect(screen.queryByText('Réussi')).toBeNull()

  await userEvent.click(screen.getByRole('radio', { name: 'Le plan XZ' }))
  expect(check).toHaveProperty('disabled', false)
  await userEvent.click(check)
  expect(
    screen.getByRole('button', { name: 'Enregistrement…' }),
  ).toHaveProperty('disabled', true)
  expect(screen.getByRole('radio', { name: 'Le plan XY' })).toHaveProperty(
    'disabled',
    true,
  )
  saved.resolve()

  const feedback = await screen.findByRole('status')
  expect(feedback.textContent).toBe('Essaie encoreXZ est vertical.')
  // The catalog progress and the resume card are fetched again.
  for (const key of [
    ['learning-progress', learner.id],
    ['learning-resume', learner.id, 'fr'],
  ])
    expect(client.getQueryState(key)?.isInvalidated).toBe(true)
  // The panel heading keeps the state of the last checked answer.
  expect(screen.getByText('À revoir')).toBeTruthy()
  expect(api.calls.find(({ method }) => method === 'POST')?.body).toEqual({
    selected: 'b',
  })
  // The saved answer cannot be sent twice.
  expect(
    screen.getByRole('button', { name: 'Vérifier ma réponse' }),
  ).toHaveProperty('disabled', true)

  // Picking another answer hides the previous feedback until it is checked.
  await userEvent.click(screen.getByRole('radio', { name: 'Le plan XY' }))
  expect(screen.queryByRole('status')).toBeNull()
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier ma réponse' }),
  )
  expect((await screen.findByRole('status')).textContent).toBe(
    'Bonne réponseXY est le plan de base.',
  )
  expect(screen.getByText('Réussi')).toBeTruthy()
  expect(screen.queryByText('À revoir')).toBeNull()
  expect(
    api.calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
  ).toEqual([{ selected: 'b' }, { selected: 'a' }])
})

it('restores a previous correct answer', async () => {
  mockApi({
    [`GET ${lessonApi}/exercise`]: {
      body: { ...exercise, result: results.a },
    },
  })
  await renderWithProviders(<LessonExercise {...props} />)
  expect(
    await screen.findByRole('radio', { name: 'Le plan XY' }),
  ).toHaveProperty('checked', true)
  expect(screen.getByRole('status').textContent).toContain('Bonne réponse')
  expect(screen.getByText('Réussi')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Vérifier ma réponse' }),
  ).toHaveProperty('disabled', true)
})

it('tells English readers the exercise is in French', async () => {
  mockApi({ [`GET ${lessonApi}/exercise`]: { body: exercise } })
  await renderWithProviders(<LessonExercise {...props} />, { language: 'en' })
  expect(
    await screen.findByText('This content is available in French.'),
  ).toBeTruthy()
  expect(screen.getByText('Le plan XY').getAttribute('lang')).toBe('fr')
})

it('resends the same answer after a failed check', async () => {
  let attempts = 0
  const api = mockApi({
    [`GET ${lessonApi}/exercise`]: () => ({
      body: { ...exercise, result: attempts > 1 ? results.b : null },
    }),
    [`POST ${lessonApi}/exercise`]: () =>
      ++attempts === 1 ? apiError('INTERNAL_ERROR') : { body: results.b },
  })
  await renderWithProviders(<LessonExercise {...props} />)
  await userEvent.click(
    await screen.findByRole('radio', { name: 'Le plan XZ' }),
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier ma réponse' }),
  )
  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect((await screen.findByRole('status')).textContent).toContain(
    'Essaie encore',
  )
  expect(
    api.calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
  ).toEqual([{ selected: 'b' }, { selected: 'b' }])
})

it('reloads the exercise after a failure', async () => {
  let attempts = 0
  mockApi({
    [`GET ${lessonApi}/exercise`]: () =>
      ++attempts === 1 ? apiError('FORBIDDEN', 403) : { body: exercise },
  })
  await renderWithProviders(<LessonExercise {...props} />)
  expect(await screen.findByText('Cet accès est refusé.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByRole('radio', { name: 'Le plan YZ' })).toBeTruthy()
})
