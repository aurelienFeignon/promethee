// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from '@mui/material/styles'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nextProvider } from 'react-i18next'
import { createI18n } from '@promethee/i18n'
import App from './App'
import { theme } from './theme'
import { admin, learner, mockApi, renderWithProviders } from './test/render'
import {
  apiError,
  electronicsSummary,
  freecadSummary,
  historyEntry,
  lessonRoute,
  printingSummary,
} from './test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('announces loading and renders a validated API response', async () => {
  let respond!: (response: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          respond = resolve
        }),
    ),
  )
  const i18n = await createI18n()
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme} defaultMode="dark">
        <QueryClientProvider client={new QueryClient()}>
          <App />
        </QueryClientProvider>
      </ThemeProvider>
    </I18nextProvider>,
  )
  expect(screen.getByText('Connexion à l’API…')).toBeTruthy()
  respond(Response.json({ name: 'Prométhée', apiVersion: 1 }))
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
  const latest = screen.getByRole('link', { name: 'First sketch' })
  expect(latest.getAttribute('href')).toBe(lessonRoute)
  expect(latest.getAttribute('lang')).toBe('en')
  expect(
    screen.getByRole('link', { name: 'Historique' }).getAttribute('href'),
  ).toBe('/history')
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
  expect(screen.queryByRole('article')).toBeNull()
})

it('retries each dashboard section independently', async () => {
  const failures = new Set(['/paths', '/me/learning-history', '/info'])
  const failOnce = (path: string, body: unknown) => () => {
    if (failures.delete(path)) return apiError('DATABASE_UNAVAILABLE', 503)
    return { body }
  }
  mockApi({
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
  const section = (name: string) =>
    screen.getByRole('heading', { level: 2, name }).parentElement!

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
