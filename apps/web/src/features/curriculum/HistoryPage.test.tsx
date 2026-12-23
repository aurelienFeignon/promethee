// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HistoryPage } from './HistoryPage'
import {
  apiError,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { completedAt, historyEntry } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('lists completed lessons with their date and realization, page by page', async () => {
  const api = mockApi({
    'GET /me/learning-history': ({ url }) =>
      url.searchParams.get('page') === '1'
        ? {
            body: {
              entries: [
                historyEntry({ realization: 'plaque.stl' }),
                historyEntry({
                  lessonSlug: 'constraints',
                  title: 'Constraints',
                  locale: 'en',
                }),
              ],
              hasMore: true,
            },
          }
        : {
            body: {
              entries: [
                historyEntry({ lessonSlug: 'pad', title: 'Protrusion' }),
              ],
              hasMore: false,
            },
          },
  })
  await renderWithProviders(<HistoryPage userId={learner.id} />)
  expect(
    screen.getByRole('heading', { level: 1, name: 'Historique' }),
  ).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe(
    'Chargement de ta progression…',
  )

  const first = await screen.findByRole('link', { name: /Première esquisse/ })
  expect(first.getAttribute('href')).toBe(
    '/paths/freecad/modules/discovery/lessons/first-sketch',
  )
  const date = new Intl.DateTimeFormat('fr', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(completedAt))
  expect(first.textContent).toContain(`${date} · Réalisation : plaque.stl`)
  expect(first.querySelector('time')?.getAttribute('dateTime')).toBe(
    completedAt,
  )
  const second = screen.getByRole('link', { name: /Constraints/ })
  expect(second.textContent).not.toContain('Réalisation')
  expect(within(second).getByText('Constraints').getAttribute('lang')).toBe(
    'en',
  )

  await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }))
  expect(await screen.findByRole('link', { name: /Protrusion/ })).toBeTruthy()
  expect(screen.getByText('Page 2')).toBeTruthy()
  expect(api.calls.map(({ url }) => url.searchParams.get('page'))).toEqual([
    '1',
    '2',
  ])
})

it('explains that completed lessons will appear here', async () => {
  mockApi({
    'GET /me/learning-history': { body: { entries: [], hasMore: false } },
  })
  await renderWithProviders(<HistoryPage userId={learner.id} />)
  expect(
    await screen.findByText('Les leçons que tu termines apparaîtront ici.'),
  ).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Page suivante' })).toBeNull()
})

it('reloads the history after a failure', async () => {
  let attempts = 0
  mockApi({
    'GET /me/learning-history': () =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: { entries: [historyEntry()], hasMore: false } },
  })
  await renderWithProviders(<HistoryPage userId={learner.id} />)
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('link', { name: /Première esquisse/ }),
  ).toBeTruthy()
})
