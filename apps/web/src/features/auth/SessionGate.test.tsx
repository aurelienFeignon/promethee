// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SessionGate } from './SessionGate'
import {
  FakeEventSource,
  parent,
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import {
  freecadSummary,
  lessonApi,
  lessonPageRoutes,
  rewards,
} from '../../test/curriculum-fixtures'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

const workshopRoutes = {
  'GET /info': { body: { name: 'Prométhée', apiVersion: 1 } },
  'GET /paths': { body: [freecadSummary] },
  'GET /me/learning-history': { body: { entries: [], hasMore: false } },
  'GET /me/photo': { body: { image: null } },
  'GET /me/resume': { body: { resume: null } },
  'GET /me/progress': { body: { courses: [] } },
  'GET /auth/devices': { body: [] },
}
const photo = btoa('profile photo bytes')

const signIn = async (email = 'louve@example.test', password = 'secret') => {
  await userEvent.type(
    await screen.findByLabelText('E-mail ou identifiant', { exact: false }),
    email,
  )
  await userEvent.type(
    screen.getByLabelText('Mot de passe', { exact: false }),
    password,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
}

it('checks the session then signs a learner into the workshop', async () => {
  const login = deferred<void>()
  const api = mockApi({
    ...workshopRoutes,
    'GET /me': apiError('UNAUTHENTICATED', 401),
    'POST /auth/login': async () => {
      await login.promise
      return { body: learner }
    },
  })
  await renderWithProviders(<SessionGate />)
  expect(screen.getByRole('status').textContent).toBe(
    'Vérification de la session…',
  )
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Bienvenue dans l’atelier Prométhée',
    }),
  ).toBeTruthy()

  expect(
    await screen.findByRole('heading', {
      level: 2,
      name: 'Connexion à l’atelier',
    }),
  ).toBeTruthy()
  expect(screen.queryByText(/Ta session a expiré/)).toBeNull()
  await signIn()
  expect(
    screen.getByRole('button', { name: 'Connexion en cours…' }),
  ).toHaveProperty('disabled', true)
  login.resolve()

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Bonjour Louve !' }),
  ).toBeTruthy()
  expect(api.calls.find(({ path }) => path === '/auth/login')?.body).toEqual({
    email: 'louve@example.test',
    password: 'secret',
  })
  expect(screen.getByRole('button', { name: 'Mon compte' }).textContent).toBe(
    'LLouveProfil enfant',
  )
})

it('keeps the email and clears the password after a refused sign-in', async () => {
  mockApi({
    'GET /me': apiError('UNAUTHENTICATED', 401),
    'POST /auth/login': apiError('INVALID_CREDENTIALS', 401),
  })
  await renderWithProviders(<SessionGate />)
  await signIn('louve@example.test', 'wrong')
  expect(
    await screen.findByText(
      'Identifiant, adresse e-mail ou mot de passe incorrect.',
    ),
  ).toBeTruthy()
  expect(
    screen.getByLabelText<HTMLInputElement>('E-mail ou identifiant', {
      exact: false,
    }).value,
  ).toBe('louve@example.test')
  expect(
    screen.getByLabelText<HTMLInputElement>('Mot de passe', { exact: false })
      .value,
  ).toBe('')
})

it('reports an unreachable API during sign-in', async () => {
  mockApi({
    'GET /me': apiError('UNAUTHENTICATED', 401),
    'POST /auth/login': () => {
      throw new Error('offline')
    },
  })
  await renderWithProviders(<SessionGate />)
  await signIn()
  expect(await screen.findByText('Impossible de joindre l’API.')).toBeTruthy()
})

it('retries when the session cannot be checked', async () => {
  let attempts = 0
  mockApi({
    'GET /me': () =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : apiError('UNAUTHENTICATED', 401),
  })
  await renderWithProviders(<SessionGate />)
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('button', { name: 'Se connecter' }),
  ).toBeTruthy()
  expect(screen.queryByText('La base est indisponible.')).toBeNull()
})

it('translates the sign-in page when the language changes', async () => {
  mockApi({ 'GET /me': apiError('UNAUTHENTICATED', 401) })
  await renderWithProviders(<SessionGate />)
  await screen.findByRole('button', { name: 'Se connecter' })
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'Langue' }),
    'en',
  )
  expect(
    await screen.findByRole('heading', { name: 'Sign in to the workshop' }),
  ).toBeTruthy()
  expect(
    screen.getByLabelText('Email or identifier', { exact: false }),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
})

it('shows the profile photo and signs out from the account dialog', async () => {
  const signOut = deferred<void>()
  const api = mockApi({
    ...workshopRoutes,
    'GET /me': { body: parent },
    'GET /me/photo': { body: { image: photo } },
    'POST /auth/logout': async () => {
      await signOut.promise
      return { status: 204 }
    },
  })
  const { container, client } = await renderWithProviders(<SessionGate />)
  await screen.findByRole('heading', { level: 1, name: 'Bonjour Papa !' })
  // The signed-in workshop listens to the realtime notices.
  expect(FakeEventSource.instances.map(({ url }) => url)).toEqual([
    '/api/v1/events',
  ])
  await vi.waitFor(() =>
    expect(container.querySelector('header img')?.getAttribute('src')).toBe(
      `data:image/jpeg;base64,${photo}`,
    ),
  )

  await userEvent.click(screen.getByRole('button', { name: 'Mon compte' }))
  const dialog = screen.getByRole('dialog', { name: 'Mon compte' })
  expect(
    within(dialog).getByRole('button', { name: 'Changer la photo' }),
  ).toBeTruthy()
  expect(
    await within(dialog).findByText('Aucun appareil mobile n’est connecté.'),
  ).toBeTruthy()
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Se déconnecter' }),
  )
  expect(
    within(dialog).getByRole('button', { name: 'Déconnexion en cours…' }),
  ).toHaveProperty('disabled', true)
  signOut.resolve()

  expect(
    await screen.findByRole('button', { name: 'Se connecter' }),
  ).toBeTruthy()
  expect(screen.queryByText(/Ta session a expiré/)).toBeNull()
  expect(api.calls.at(-1)?.path).toBe('/auth/logout')
  // Private data of the previous session leaves the cache.
  expect(client.getQueryData(['catalog', 'fr'])).toBeUndefined()
  expect(client.getQueryData(['session'])).toBeNull()
  expect(FakeEventSource.instances).toHaveLength(1)
  expect(FakeEventSource.instances[0]!.readyState).toBe(FakeEventSource.CLOSED)
})

it('keeps the session open when signing out fails', async () => {
  mockApi({
    ...workshopRoutes,
    'GET /me': { body: learner },
    'POST /auth/logout': apiError('INTERNAL_ERROR'),
  })
  await renderWithProviders(<SessionGate />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))
  const dialog = screen.getByRole('dialog', { name: 'Mon compte' })
  expect(
    await within(dialog).findByText('Une erreur est survenue.'),
  ).toBeTruthy()
  expect(
    within(dialog).getByRole('button', { name: 'Se déconnecter' }),
  ).toHaveProperty('disabled', false)
})

it('asks to sign in again when the session expires', async () => {
  let signedIn = true
  mockApi({
    ...workshopRoutes,
    'GET /me': () =>
      signedIn ? { body: learner } : apiError('UNAUTHENTICATED', 401),
  })
  const { client } = await renderWithProviders(<SessionGate />)
  await screen.findByRole('heading', { level: 1, name: 'Bonjour Louve !' })

  signedIn = false
  // Same effect as the periodic session check.
  await client.refetchQueries({ queryKey: ['session'] })
  expect(
    await screen.findByText(
      'Ta session a expiré. Reconnecte-toi pour continuer.',
    ),
  ).toBeTruthy()
})

it('opens the practical review only for an administrator', async () => {
  mockApi({
    ...workshopRoutes,
    'GET /me': { body: parent },
    'GET /me/rewards': { body: rewards() },
    'GET /me/skills': { body: [] },
    'GET /skills/first-sketch/practical-reviews': { body: [] },
  })
  await renderWithProviders(<SessionGate />, { route: '/skills' })
  expect(
    await screen.findByRole('region', { name: 'Valider les esquisses' }),
  ).toBeTruthy()
})

it('hides the practical review from a learner', async () => {
  const api = mockApi({
    ...workshopRoutes,
    'GET /me': { body: learner },
    'GET /me/rewards': { body: rewards() },
    'GET /me/skills': { body: [] },
  })
  await renderWithProviders(<SessionGate />, { route: '/skills' })
  expect(
    await screen.findByText('Aucune compétence disponible pour le moment.'),
  ).toBeTruthy()
  expect(
    screen.queryByRole('region', { name: 'Valider les esquisses' }),
  ).toBeNull()
  expect(api.calls.some(({ path }) => path.includes('practical-reviews'))).toBe(
    false,
  )
})

it.each([
  ['/skills', 'Compétences'],
  ['/history', 'Historique'],
])('sends the former address %s to its progress tab', async (route, tab) => {
  mockApi({
    ...workshopRoutes,
    'GET /me': { body: learner },
    'GET /me/rewards': { body: rewards() },
    'GET /me/skills': { body: [] },
  })
  await renderWithProviders(<SessionGate />, { route })
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Progrès' }),
  ).toBeTruthy()
  expect(
    screen.getByRole('tab', { name: tab }).getAttribute('aria-selected'),
  ).toBe('true')
  expect(screen.getByRole('tabpanel', { name: tab })).toBeTruthy()
})

it('sends unknown addresses back to the dashboard', async () => {
  mockApi({ ...workshopRoutes, 'GET /me': { body: learner } })
  await renderWithProviders(<SessionGate />, { route: '/nowhere' })
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Bonjour Louve !' }),
  ).toBeTruthy()
})

it('loads the lesson player on demand', async () => {
  mockApi({
    ...workshopRoutes,
    ...lessonPageRoutes(),
    'GET /me': { body: learner },
  })
  await renderWithProviders(<SessionGate />, { route: `${lessonApi}/play` })
  expect(
    await screen.findByRole('heading', { level: 2, name: 'Ouvrir Sketcher' }),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Continuer' })).toBeTruthy()
})

it('loads the page of a template and of a print slip on demand', async () => {
  const id = '3b1f6c2e-8d4a-4f0b-9a1c-000000000001'
  mockApi({
    ...workshopRoutes,
    'GET /me': { body: learner },
    [`GET /artifacts/${id}/print-slip`]: apiError('LESSON_REQUIRED', 409),
  })
  await renderWithProviders(<SessionGate />, { route: `/library/${id}/print` })
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Apprendre d’abord' }),
  ).toBeTruthy()
  cleanup()
  await renderWithProviders(<SessionGate />, {
    route: '/library/templates/phone-stand',
  })
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'Support de téléphone',
    }),
  ).toBeTruthy()
})

it('reads the profile again when a privilege is refused', async () => {
  let privileges: string[] = [...learner.privileges]
  const api = mockApi({
    ...workshopRoutes,
    'GET /me': () => ({ body: { ...learner, privileges } }),
    'GET /me/rewards': { body: rewards() },
    'GET /me/skills': () => {
      privileges = privileges.filter((code) => code !== 'skills.read')
      return apiError('PRIVILEGE_REQUIRED', 403, { privilege: 'skills.read' })
    },
  })
  await renderWithProviders(<SessionGate />, { route: '/progress' })
  // The refusal reads the profile again at once, not at the next minute.
  await vi.waitFor(() =>
    expect(api.calls.filter(({ path }) => path === '/me')).toHaveLength(2),
  )
})
