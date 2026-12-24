// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import {
  admin,
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from './test/render'
import {
  electronicsSummary,
  freecadSummary,
  historyEntry,
  lessonApi,
  printingSummary,
  resumeBody,
} from './test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('announces loading and renders a validated API response', async () => {
  const info = deferred<{ body: unknown }>()
  mockApi({ 'GET /info': () => info.promise })
  await renderWithProviders(<App />)
  expect(screen.getByText('Connexion à l’API…')).toBeTruthy()
  info.resolve({ body: { name: 'Prométhée', apiVersion: 1 } })
  expect(await screen.findByText('Connecté à Prométhée · API v1')).toBeTruthy()
})

const dashboardRoutes = {
  'GET /info': { body: { name: 'Prométhée', apiVersion: 1 } },
  'GET /paths': {
    body: [printingSummary, freecadSummary, electronicsSummary],
  },
  'GET /me/learning-history': {
    body: {
      entries: [historyEntry({ title: 'First sketch', locale: 'en' })],
      hasMore: true,
    },
  },
  'GET /me/resume': { body: resumeBody(2) },
}

it('welcomes a learner with their progress and the featured course', async () => {
  const api = mockApi(dashboardRoutes)
  await renderWithProviders(<App profile={learner} />)

  expect(document.title).toBe('Prométhée')
  expect(screen.getByText('Profil apprenant')).toBeTruthy()
  expect(
    screen.getByRole('heading', { level: 1, name: 'Bonjour Louve !' }),
  ).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Explorer les parcours' })
      .getAttribute('href'),
  ).toBe('/paths')

  expect(
    await screen.findByRole('heading', {
      level: 3,
      name: 'Concevoir avec FreeCAD',
    }),
  ).toBeTruthy()
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByText('3').nextElementSibling?.textContent).toBe(
    'Parcours publiés',
  )
  // More completed lessons exist than the first history page holds.
  expect(screen.getByText('1+').nextElementSibling?.textContent).toBe(
    'Leçons terminées',
  )
  // The resume card comes before the learning paths.
  const resume = await screen.findByRole('link', {
    name: 'Reprendre la leçon',
  })
  expect(resume.getAttribute('href')).toBe(`${lessonApi}/play`)
  expect(
    resume.compareDocumentPosition(
      screen.getByRole('heading', { name: 'Parcours d’apprentissage' }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  const latest = screen.getByRole('link', { name: 'First sketch' })
  expect(latest.getAttribute('href')).toBe(lessonApi)
  expect(latest.getAttribute('lang')).toBe('en')
  expect(
    screen.getByRole('link', { name: 'Historique' }).getAttribute('href'),
  ).toBe('/progress/history')
  expect(
    within(screen.getByRole('region', { name: 'État de l’API' })).getByRole(
      'status',
    ).textContent,
  ).toBe('Connecté à Prométhée · API v1')
  expect(
    api.calls
      .find(({ path }) => path === '/me/learning-history')
      ?.url.searchParams.get('page'),
  ).toBe('1')
})

it('introduces the administrator role and the empty workshop', async () => {
  mockApi({
    ...dashboardRoutes,
    'GET /paths': { body: [] },
    'GET /me/learning-history': { body: { entries: [], hasMore: false } },
    'GET /me/resume': { body: { resume: null } },
  })
  await renderWithProviders(<App profile={admin} />)
  expect(screen.getByText('Administrateur')).toBeTruthy()
  expect(
    await screen.findByText('Aucun parcours publié pour le moment.'),
  ).toBeTruthy()
  expect(
    await screen.findByText('Les leçons que tu termines apparaîtront ici.'),
  ).toBeTruthy()
  expect(screen.getAllByText('0')).toHaveLength(2)
  expect(
    await screen.findByRole('link', { name: 'Choisir un parcours' }),
  ).toBeTruthy()
  expect(screen.queryByRole('article')).toBeNull()
})

it('retries each dashboard section independently', async () => {
  const failures = new Set(['/paths', '/me/learning-history', '/info'])
  const failOnce = (path: string, body: unknown) => () => {
    if (failures.delete(path)) return apiError('DATABASE_UNAVAILABLE', 503)
    return { body }
  }
  mockApi({
    'GET /me/resume': dashboardRoutes['GET /me/resume'],
    'GET /info': failOnce('/info', dashboardRoutes['GET /info'].body),
    'GET /paths': failOnce('/paths', dashboardRoutes['GET /paths'].body),
    'GET /me/learning-history': failOnce(
      '/me/learning-history',
      dashboardRoutes['GET /me/learning-history'].body,
    ),
  })
  await renderWithProviders(<App profile={learner} />)
  await vi.waitFor(() =>
    expect(screen.getAllByText('La base est indisponible.')).toHaveLength(3),
  )
  const section = (name: string) => screen.getByRole('region', { name })

  await userEvent.click(
    within(section('Parcours d’apprentissage')).getByRole('button', {
      name: 'Réessayer',
    }),
  )
  expect(
    await screen.findByRole('heading', { name: 'Concevoir avec FreeCAD' }),
  ).toBeTruthy()
  expect(screen.getAllByText('La base est indisponible.')).toHaveLength(2)

  await userEvent.click(
    within(section('Dernière leçon terminée')).getByRole('button', {
      name: 'Réessayer',
    }),
  )
  expect(await screen.findByRole('link', { name: 'First sketch' })).toBeTruthy()

  await userEvent.click(
    within(screen.getByRole('region', { name: 'État de l’API' })).getByRole(
      'button',
      { name: 'Réessayer' },
    ),
  )
  expect(await screen.findByText('Connecté à Prométhée · API v1')).toBeTruthy()
  expect(screen.queryByText('La base est indisponible.')).toBeNull()
})

it('only checks the API before sign-in, in English', async () => {
  const api = mockApi(dashboardRoutes)
  await renderWithProviders(<App />, { language: 'en' })
  expect(
    await screen.findByText('Connected to Prométhée · API v1'),
  ).toBeTruthy()
  expect(
    screen.getByRole('heading', { level: 1, name: 'Prométhée' }),
  ).toBeTruthy()
  expect(screen.queryByRole('link')).toBeNull()
  expect(api.calls.map(({ path }) => path)).toEqual(['/info'])
})
