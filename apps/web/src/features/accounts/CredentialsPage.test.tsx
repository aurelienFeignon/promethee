// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { QueryClient } from '@tanstack/react-query'
import { SessionGate } from '../auth/SessionGate'
import { CredentialsPage } from './CredentialsPage'
import {
  apiError,
  learner,
  mockApi,
  parent,
  renderWithProviders,
} from '../../test/render'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const at = '2026-12-25T10:00:00.000Z'
/** An obviously fake key: no real key is ever used in the tests. */
const fakeKey = 'sk-ant-FAKE-web-test-0000000000000000'
const info = (aiAvailable: boolean) => ({
  body: { name: 'Prométhée', apiVersion: 1, aiAvailable },
})
const credential = (id: string, label: string) => ({
  id,
  provider: 'ANTHROPIC',
  label,
  createdAt: at,
  verifiedAt: at,
})
const first = credential('9f7d4f08-2d43-4b61-9c39-2f1ab8a0f101', 'Atelier')

/** The mutations cached by the page: none may hold a key in clear. */
const cachedVariables = (client: QueryClient) =>
  JSON.stringify(
    client
      .getMutationCache()
      .getAll()
      .map(({ state }) => state.variables),
  )

async function typeKey(scope: HTMLElement, label: string, key: string) {
  const name = within(scope).getByLabelText(/^Nom de la clé/)
  await userEvent.clear(name)
  await userEvent.type(name, label)
  await userEvent.type(within(scope).getByLabelText(/^Clé d’API/), key)
}

it('adds a key after the password and never shows it again', async () => {
  let stored: ReturnType<typeof credential>[] = []
  let confirmed = false
  const api = mockApi({
    'GET /info': info(true),
    'GET /provider-credentials': () => ({ body: stored }),
    'POST /auth/reconfirm': () => {
      confirmed = true
      return { body: { until: at } }
    },
    'POST /provider-credentials': ({ body }) => {
      if (!confirmed) return apiError('REAUTH_REQUIRED', 403)
      stored = [credential(first.id, (body as { label: string }).label)]
      return { status: 201, body: stored[0] }
    },
  })
  const { client } = await renderWithProviders(
    <CredentialsPage userId={parent.id} />,
  )
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'Assistant : clés de fournisseur',
    }),
  ).toBeTruthy()
  expect(await screen.findByText('Aucune clé enregistrée.')).toBeTruthy()
  expect(
    screen.getByText(/workspace Anthropic réservé à Prométhée/),
  ).toBeTruthy()
  expect(
    screen.getByText(
      'Dans la console Anthropic, n’active aucun partage de données avec Anthropic pour ce workspace.',
    ),
  ).toBeTruthy()
  // What the provider may read: free texts, never a child's profile.
  expect(
    screen.getByText(/aucune donnée de profil d’enfant n’est envoyée/),
  ).toBeTruthy()
  const secret = screen.getByLabelText(/^Clé d’API/)
  expect(secret.getAttribute('type')).toBe('password')
  await typeKey(document.body, 'Atelier', fakeKey)
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier et enregistrer' }),
  )

  const dialog = await screen.findByRole('dialog', {
    name: 'Confirme ton mot de passe',
  })
  expect(within(dialog).getByText(/Enregistrer une clé demande/)).toBeTruthy()
  await userEvent.type(within(dialog).getByLabelText(/^Mot de passe/), 'pw')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Confirmer' }),
  )
  expect(
    await screen.findByText('Clé « Atelier » vérifiée et enregistrée.'),
  ).toBeTruthy()
  const item = await screen.findByRole('listitem')
  expect(within(item).getByText('Atelier')).toBeTruthy()
  expect(document.body.textContent).not.toContain(fakeKey)
  expect(screen.getByLabelText(/^Clé d’API/)).toHaveProperty('value', '')
  // Neither the refused attempt nor the saved one keeps the key.
  expect(cachedVariables(client)).not.toContain(fakeKey)
  const posts = api.calls.filter(({ method }) => method === 'POST')
  expect(posts.at(-1)).toMatchObject({
    path: '/provider-credentials',
    body: { provider: 'ANTHROPIC', label: 'Atelier', apiKey: fakeKey },
  })
})

it('shows a refused key and stores nothing', async () => {
  mockApi({
    'GET /info': info(true),
    'GET /provider-credentials': { body: [] },
    'POST /provider-credentials': apiError('CREDENTIAL_REFUSED', 400),
  })
  const { client } = await renderWithProviders(
    <CredentialsPage userId={parent.id} />,
  )
  await screen.findByText('Aucune clé enregistrée.')
  await typeKey(document.body, 'Atelier', fakeKey)
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier et enregistrer' }),
  )
  expect(
    await screen.findByText(/Le fournisseur a refusé cette clé/),
  ).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(cachedVariables(client)).not.toContain(fakeKey)
  expect(
    screen.getByRole('button', { name: 'Vérifier et enregistrer' }),
  ).toHaveProperty('disabled', false)
})

it('replaces a key and deletes another after confirming', async () => {
  const second = credential('9f7d4f08-2d43-4b61-9c39-2f1ab8a0f102', 'Maison')
  let stored = [first, second]
  const api = mockApi({
    'GET /info': info(true),
    'GET /provider-credentials': () => ({ body: stored }),
    [`PUT /provider-credentials/${first.id}`]: ({ body }) => {
      stored = [{ ...first, label: (body as { label: string }).label }, second]
      return { body: stored[0] }
    },
    [`DELETE /provider-credentials/${second.id}`]: () => {
      stored = stored.filter(({ id }) => id !== second.id)
      return { status: 204 }
    },
  })
  await renderWithProviders(<CredentialsPage userId={parent.id} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Remplacer la clé Atelier' }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Remplacer la clé « Atelier »',
  })
  expect(within(dialog).getByLabelText(/^Nom de la clé/)).toHaveProperty(
    'value',
    'Atelier',
  )
  await typeKey(dialog, 'Atelier 2', fakeKey)
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Remplacer' }),
  )
  expect(await screen.findByText('Clé « Atelier 2 » remplacée.')).toBeTruthy()
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.calls.find(({ method }) => method === 'PUT')?.body).toEqual({
    label: 'Atelier 2',
    apiKey: fakeKey,
  })

  await userEvent.click(
    screen.getByRole('button', { name: 'Supprimer la clé Maison' }),
  )
  const confirm = await screen.findByRole('dialog', {
    name: 'Supprimer la clé « Maison » ?',
  })
  // Cancelling keeps the key.
  await userEvent.click(
    within(confirm).getByRole('button', { name: 'Annuler' }),
  )
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.calls.some(({ method }) => method === 'DELETE')).toBe(false)
  await userEvent.click(
    screen.getByRole('button', { name: 'Supprimer la clé Maison' }),
  )
  await userEvent.click(
    within(
      await screen.findByRole('dialog', {
        name: 'Supprimer la clé « Maison » ?',
      }),
    ).getByRole('button', { name: 'Supprimer' }),
  )
  expect(await screen.findByText('Clé « Maison » supprimée.')).toBeTruthy()
  await vi.waitFor(() =>
    expect(
      screen.queryByRole('button', { name: 'Supprimer la clé Maison' }),
    ).toBeNull(),
  )
})

it('shows the assistant unavailable and still lets a key be deleted', async () => {
  mockApi({
    'GET /info': info(false),
    'GET /provider-credentials': { body: [first] },
    [`DELETE /provider-credentials/${first.id}`]: apiError('NOT_FOUND', 404),
  })
  await renderWithProviders(<CredentialsPage userId={parent.id} />)
  expect(
    await screen.findByText(/L’assistant est indisponible sur ce serveur/),
  ).toBeTruthy()
  expect(screen.queryByLabelText(/^Clé d’API/)).toBeNull()
  expect(screen.queryByRole('button', { name: /^Remplacer/ })).toBeNull()
  await userEvent.click(
    await screen.findByRole('button', { name: 'Supprimer la clé Atelier' }),
  )
  await userEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Supprimer',
    }),
  )
  // Gone elsewhere: the dialog closes on the error, the list refreshes.
  expect(await screen.findByText('La ressource est introuvable.')).toBeTruthy()
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('shows a failed deletion in its dialog, which stays open', async () => {
  mockApi({
    'GET /info': info(true),
    'GET /provider-credentials': { body: [first] },
    [`DELETE /provider-credentials/${first.id}`]: apiError(
      'INTERNAL_ERROR',
      500,
    ),
  })
  await renderWithProviders(<CredentialsPage userId={parent.id} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Supprimer la clé Atelier' }),
  )
  const dialog = await screen.findByRole('dialog')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Supprimer' }),
  )
  expect(
    await within(dialog).findByText('Une erreur est survenue.'),
  ).toBeTruthy()
  expect(screen.getByRole('dialog')).toBe(dialog)
})

it('tells when the server cannot say whether the assistant runs', async () => {
  let infos = 0
  mockApi({
    'GET /info': () =>
      ++infos === 1 ? apiError('INTERNAL_ERROR', 500) : info(true),
    'GET /provider-credentials': { body: [] },
  })
  await renderWithProviders(<CredentialsPage userId={parent.id} />)
  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  expect(screen.queryByLabelText(/^Clé d’API/)).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByLabelText(/^Clé d’API/)).toBeTruthy()
  expect(screen.queryByText('Une erreur est survenue.')).toBeNull()
})

it('links the keys from « Mon compte » for an adult only', async () => {
  mockApi({
    'GET /me': { body: parent },
    'GET /info': info(true),
    'GET /me/photo': { body: { image: null } },
    'GET /auth/devices': { body: [] },
    'GET /paths': { body: [] },
    'GET /me/learning-history': {
      body: { entries: [], hasMore: false, page: 1 },
    },
    'GET /provider-credentials': { body: [] },
  })
  await renderWithProviders(<SessionGate />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
  await userEvent.click(
    await screen.findByRole('link', {
      name: 'Assistant : clés de fournisseur',
    }),
  )
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'Assistant : clés de fournisseur',
    }),
  ).toBeTruthy()
  cleanup()

  mockApi({
    'GET /me': { body: learner },
    'GET /info': info(true),
    'GET /me/photo': { body: { image: null } },
    'GET /paths': { body: [] },
    'GET /me/learning-history': {
      body: { entries: [], hasMore: false, page: 1 },
    },
  })
  await renderWithProviders(<SessionGate />, { route: '/account/assistant' })
  await userEvent.click(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
  expect(
    await screen.findByRole('link', { name: 'Ce que voient tes parents' }),
  ).toBeTruthy()
  expect(
    screen.queryByRole('link', { name: 'Assistant : clés de fournisseur' }),
  ).toBeNull()
  // The address leads a child back to its home page.
  expect(
    screen.queryByRole('heading', { name: 'Assistant : clés de fournisseur' }),
  ).toBeNull()
})

it('asks the password before a replacement, and forgets a cancelled one', async () => {
  let confirmed = false
  let lists = 0
  const api = mockApi({
    'GET /info': info(true),
    'GET /provider-credentials': () =>
      ++lists === 1 ? apiError('INTERNAL_ERROR', 500) : { body: [first] },
    'POST /auth/reconfirm': () => {
      confirmed = true
      return { body: { until: at } }
    },
    [`PUT /provider-credentials/${first.id}`]: () =>
      confirmed ? { body: first } : apiError('REAUTH_REQUIRED', 403),
  })
  const { client } = await renderWithProviders(
    <CredentialsPage userId={parent.id} />,
  )
  // A list that fails to load offers to try again.
  await userEvent.click(
    await screen.findByRole('button', { name: 'Réessayer' }),
  )
  const replaceButton = await screen.findByRole('button', {
    name: 'Remplacer la clé Atelier',
  })

  // Cancelling the replacement sends nothing.
  await userEvent.click(replaceButton)
  await userEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Annuler',
    }),
  )
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  await userEvent.click(replaceButton)
  await typeKey(await screen.findByRole('dialog'), 'Atelier', fakeKey)
  await userEvent.click(screen.getByRole('button', { name: 'Remplacer' }))
  let password = await screen.findByRole('dialog', {
    name: 'Confirme ton mot de passe',
  })
  // A cancelled reconfirmation retries nothing.
  await userEvent.click(
    within(password).getByRole('button', { name: 'Annuler' }),
  )
  await vi.waitFor(() =>
    expect(
      screen.queryByRole('dialog', { name: 'Confirme ton mot de passe' }),
    ).toBeNull(),
  )
  expect(api.calls.filter(({ method }) => method === 'PUT')).toHaveLength(1)
  expect(cachedVariables(client)).not.toContain(fakeKey)

  await userEvent.click(screen.getByRole('button', { name: 'Remplacer' }))
  password = await screen.findByRole('dialog', {
    name: 'Confirme ton mot de passe',
  })
  await userEvent.type(within(password).getByLabelText(/^Mot de passe/), 'pw')
  await userEvent.click(
    within(password).getByRole('button', { name: 'Confirmer' }),
  )
  expect(await screen.findByText('Clé « Atelier » remplacée.')).toBeTruthy()
  expect(api.calls.filter(({ method }) => method === 'PUT')).toHaveLength(3)
  expect(cachedVariables(client)).not.toContain(fakeKey)
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // Escape closes the deletion without deleting.
  await userEvent.click(
    screen.getByRole('button', { name: 'Supprimer la clé Atelier' }),
  )
  await screen.findByRole('dialog', { name: 'Supprimer la clé « Atelier » ?' })
  await userEvent.keyboard('{Escape}')
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.calls.some(({ method }) => method === 'DELETE')).toBe(false)
})
