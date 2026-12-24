// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LessonCompletion } from './LessonCompletion'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { completedAt, lessonApi, rewards } from '../../test/curriculum-fixtures'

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

it('marks the lesson complete and announces the badges it unlocked', async () => {
  const saved = deferred<{ body: unknown }>()
  const api = mockApi({
    [`GET ${lessonApi}/completion`]: { body: { completedAt: null } },
    [`POST ${lessonApi}/completion`]: () => saved.promise,
    'GET /me/rewards': {
      body: rewards([
        { id: 'first-lesson', current: 1, goal: 1, earnedAt: completedAt },
        {
          id: 'freecad-discovery',
          current: 1,
          goal: 2,
          earnedAt: '2026-11-01T10:00:00.000Z',
        },
        { id: 'five-lessons', current: 1, goal: 5, earnedAt: null },
      ]),
    },
  })
  const { client } = await renderWithProviders(<LessonCompletion {...props} />)
  client.setQueryData(['learning-history', learner.id, 1, 'fr'], {
    entries: [],
    hasMore: false,
  })
  client.setQueryData(['learning-progress', learner.id], { courses: [] })
  client.setQueryData(['learning-resume', learner.id, 'fr'], { resume: null })
  expect(screen.getByRole('status').textContent).toBe(
    'Chargement de ta progression…',
  )

  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Marquer la leçon comme terminée',
    }),
  )
  const pending = screen.getByRole('button', { name: 'Enregistrement…' })
  expect(pending).toHaveProperty('disabled', true)
  expect(api.calls.at(-1)).toMatchObject({
    method: 'POST',
    path: `${lessonApi}/completion`,
  })

  saved.resolve({ body: { completedAt } })
  expect(await screen.findByText('Leçon terminée')).toBeTruthy()
  expect(
    await screen.findByText('Nouveau badge obtenu — Premier pas'),
  ).toBeTruthy()
  // Badges earned earlier are not announced again.
  expect(screen.queryByText(/Premiers tracés/)).toBeNull()
  expect(
    screen.getByRole('link', { name: 'Voir mes badges' }).getAttribute('href'),
  ).toBe('/progress')
  // The dashboard and catalog progress are fetched again.
  for (const key of [
    ['learning-history', learner.id, 1, 'fr'],
    ['learning-progress', learner.id],
    ['learning-resume', learner.id, 'fr'],
  ])
    expect(client.getQueryState(key)?.isInvalidated).toBe(true)
})

it('shows an already completed lesson without fetching rewards', async () => {
  const api = mockApi({
    [`GET ${lessonApi}/completion`]: { body: { completedAt } },
  })
  await renderWithProviders(<LessonCompletion {...props} />, {
    language: 'en',
  })
  expect(await screen.findByText('Lesson completed')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'View my badges' })).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: 'Mark lesson as complete' }),
  ).toBeNull()
  expect(api.calls.map(({ path }) => path)).toEqual([`${lessonApi}/completion`])
})

it('lets the learner retry a failed completion', async () => {
  let attempts = 0
  mockApi({
    [`GET ${lessonApi}/completion`]: { body: { completedAt: null } },
    [`POST ${lessonApi}/completion`]: () =>
      ++attempts === 1
        ? apiError('NETWORK_ERROR', 503)
        : { body: { completedAt } },
    'GET /me/rewards': { body: rewards() },
  })
  await renderWithProviders(<LessonCompletion {...props} />)
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Marquer la leçon comme terminée',
    }),
  )
  expect(await screen.findByText('Impossible de joindre l’API.')).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: 'Marquer la leçon comme terminée' }),
  ).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('Leçon terminée')).toBeTruthy()
  expect(attempts).toBe(2)
})

it('reloads the completion status after a failure', async () => {
  let attempts = 0
  mockApi({
    [`GET ${lessonApi}/completion`]: () =>
      ++attempts === 1
        ? apiError('UNAUTHENTICATED', 401)
        : { body: { completedAt: null } },
  })
  await renderWithProviders(<LessonCompletion {...props} />)
  expect(await screen.findByText('Reconnecte-toi pour continuer.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('button', {
      name: 'Marquer la leçon comme terminée',
    }),
  ).toBeTruthy()
})
