// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SessionGate } from '../auth/SessionGate'
import { FamilyPage } from './FamilyPage'
import { ApprovalsPage } from './ApprovalsPage'
import { TransparencyPage } from './TransparencyPage'
import { birthYears } from './BirthFields'
import {
  parent,
  apiError,
  learner,
  mockApi,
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
const pendingChild = {
  ...learner,
  status: 'PENDING_CLAIM' as const,
  privileges: [],
}
const child = {
  id: learner.id,
  displayName: 'Louve',
  username: 'louve',
  age: 11,
  autonomyAllowed: true,
  guardians: [{ id: parent.id, displayName: 'Papa' }],
  privileges: [],
  blocks: [],
}
const grant = (code: string) => ({
  code,
  mode: 'AUTONOMOUS',
  grantedAt: at,
  grantedBy: 'Papa',
})
const emptyJournal = { body: { entries: [], hasMore: false } }
/** The assistant's reads of the family page, tested in assistant.test. */
const assistantRoutes = {
  'GET /info': {
    body: { name: 'Prométhée', apiVersion: 1, aiAvailable: false },
  },
  'GET /me/parent-code': { body: { set: false, setAt: null } },
  [`GET /children/${child.id}/agent/conversations`]: { body: [] },
}

/** The assistant's limit, shown under the accounts to approve. */
const agentSettings = { body: { dailyMessages: 50 } }

it('signs up a child, then shows its waiting page and its code', async () => {
  const api = mockApi({
    'GET /me': apiError('UNAUTHENTICATED', 401),
    'POST /auth/signup': { status: 201, body: pendingChild },
    'POST /me/invitation': {
      body: { code: 'ABCD-EFGH', expiresAt: '2027-01-01T10:00:00.000Z' },
    },
  })
  await renderWithProviders(<SessionGate />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Créer un compte' }),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Enfant' }))
  await userEvent.type(screen.getByLabelText(/^Identifiant/), 'louve')
  await userEvent.type(screen.getByLabelText(/^Prénom affiché/), 'Louve')
  await userEvent.type(
    screen.getByLabelText(/^Mot de passe/),
    'long enough password',
  )
  const year = String(birthYears()[8])
  await userEvent.selectOptions(
    screen.getByLabelText(/^Année de naissance/),
    year,
  )
  await userEvent.selectOptions(
    screen.getByLabelText(/^Mois de naissance/),
    '6',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }))

  expect(
    await screen.findByRole('heading', { name: 'Ton compte attend' }),
  ).toBeTruthy()
  expect(api.calls.find(({ path }) => path === '/auth/signup')?.body).toEqual({
    role: 'CHILD',
    username: 'louve',
    displayName: 'Louve',
    password: 'long enough password',
    birth: { year: Number(year), month: 6 },
  })
  await userEvent.click(
    screen.getByRole('button', { name: 'Afficher mon code' }),
  )
  expect(await screen.findByText('Code : ABCD-EFGH')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Obtenir un nouveau code' }),
  ).toBeTruthy()
  // A pending account opens no event stream.
  expect(api.calls.some(({ path }) => path === '/events')).toBe(false)
})

it('records an adult request without a session, and reports a taken child identifier', async () => {
  const api = mockApi({
    'GET /me': apiError('UNAUTHENTICATED', 401),
    'POST /auth/signup': ({ body }) =>
      (body as { role: string }).role === 'PARENT'
        ? { status: 202, body: { status: 'PENDING_APPROVAL' } }
        : apiError('IDENTIFIER_TAKEN', 409),
  })
  await renderWithProviders(<SessionGate />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Créer un compte' }),
  )
  await userEvent.type(screen.getByLabelText(/^Adresse e-mail/), 'p@x.fr')
  await userEvent.type(screen.getByLabelText(/^Prénom affiché/), 'Papa')
  await userEvent.type(
    screen.getByLabelText(/^Mot de passe/),
    'long enough password',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }))
  // The same answer whether the address was free or not, and no session.
  expect(await screen.findByText(/^Demande enregistrée/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy()
  expect(api.calls.filter(({ path }) => path === '/me')).toHaveLength(1)

  await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }))
  await userEvent.click(screen.getByRole('button', { name: 'Enfant' }))
  // Capitals are accepted: the API lowers them.
  await userEvent.type(screen.getByLabelText(/^Identifiant/), 'Louve')
  await userEvent.type(screen.getByLabelText(/^Prénom affiché/), 'Louve')
  await userEvent.type(
    screen.getByLabelText(/^Mot de passe/),
    'long enough password',
  )
  await userEvent.selectOptions(
    screen.getByLabelText(/^Année de naissance/),
    String(birthYears()[4]),
  )
  await userEvent.selectOptions(
    screen.getByLabelText(/^Mois de naissance/),
    '2',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }))
  expect(
    await screen.findByText(
      'Cette adresse ou cet identifiant est déjà utilisé.',
    ),
  ).toBeTruthy()
  expect(api.calls.at(-1)?.body).toMatchObject({
    role: 'CHILD',
    username: 'Louve',
  })
})

it('offers the birth years of a child age only', () => {
  // In December, the year of an 18th birthday holds no 17-year-old.
  expect(birthYears(new Date('2026-12-25T00:00:00Z'))).toEqual(
    Array.from({ length: 15 }, (_, index) => 2023 - index),
  )
  expect(birthYears(new Date('2026-06-01T00:00:00Z')).at(-1)).toBe(2008)
})

it('leaves the sign-up form for the sign-in form', async () => {
  mockApi({ 'GET /me': apiError('UNAUTHENTICATED', 401) })
  await renderWithProviders(<SessionGate />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Créer un compte' }),
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'J’ai déjà un compte' }),
  )
  expect(
    screen.getByRole('heading', { name: 'Connexion à l’atelier' }),
  ).toBeTruthy()
})

it('signs a child in by its identifier', async () => {
  const api = mockApi({
    'GET /me': apiError('UNAUTHENTICATED', 401),
    'POST /auth/login': { body: { ...learner, privileges: [] } },
    'GET /info': { body: { name: 'Prométhée', apiVersion: 1 } },
  })
  await renderWithProviders(<SessionGate />)
  await userEvent.type(
    await screen.findByLabelText(/^E-mail ou identifiant/),
    'louve',
  )
  await userEvent.type(screen.getByLabelText(/^Mot de passe/), 'secret')
  await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Bonjour Louve !' }),
  ).toBeTruthy()
  expect(api.calls.find(({ path }) => path === '/auth/login')?.body).toEqual({
    username: 'louve',
    password: 'secret',
  })
  // Without privileges the home page reads nothing of the workshop.
  expect(api.calls.some(({ path }) => path === '/paths')).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: 'Mon compte' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByText('Appareils connectés')).toBeNull()
  expect(within(dialog).queryByText('Ajouter une photo de profil')).toBeNull()
  await userEvent.click(
    within(dialog).getByRole('link', { name: 'Ce que voient tes parents' }),
  )
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('approves and refuses the adults who signed up', async () => {
  const pending = [
    { id: parent.id, displayName: 'Maman', email: 'maman@x.fr', createdAt: at },
    { id: learner.id, displayName: 'Inconnu', email: 'x@x.fr', createdAt: at },
  ]
  const api = mockApi({
    'GET /accounts/pending': () => ({ body: pending }),
    'GET /settings/agent': agentSettings,
    [`POST /accounts/${parent.id}/approval`]: () => {
      pending.shift()
      return { status: 204 }
    },
    [`DELETE /accounts/${learner.id}`]: apiError('NOT_FOUND', 404),
  })
  await renderWithProviders(<ApprovalsPage userId={parent.id} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Valider le compte de Maman' }),
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Refuser le compte de Inconnu' }),
  )
  expect(await screen.findByText('La ressource est introuvable.')).toBeTruthy()
  expect(api.calls.map(({ method, path }) => `${method} ${path}`)).toContain(
    `DELETE /accounts/${learner.id}`,
  )
})

it('says when no adult waits', async () => {
  mockApi({
    'GET /accounts/pending': { body: [] },
    'GET /settings/agent': agentSettings,
  })
  await renderWithProviders(<ApprovalsPage userId={parent.id} />)
  expect(
    await screen.findByText('Aucun compte n’attend de validation.'),
  ).toBeTruthy()
})

it('claims a child, then opens a feature after the password', async () => {
  let children: (typeof child)[] = []
  let confirmed = false
  const api = mockApi({
    ...assistantRoutes,
    'GET /children': () => ({ body: children }),
    'POST /guardianship/claims': ({ body }) => {
      if ((body as { code: string }).code !== 'ABCD-EFGH')
        return apiError('INVALID_INVITATION', 400)
      children = [child]
      return { body: child }
    },
    [`GET /children/${child.id}/journal`]: emptyJournal,
    [`GET /children/${child.id}/print-launches`]: emptyJournal,
    [`GET /children/${child.id}/devices`]: { body: [] },
    'POST /auth/reconfirm': ({ body }) => {
      if ((body as { password: string }).password !== 'secret')
        return apiError('INVALID_CREDENTIALS', 401)
      confirmed = true
      return { body: { until: at } }
    },
    [`PATCH /children/${child.id}/privileges`]: () =>
      confirmed
        ? {
            body: {
              ...child,
              privileges: [grant('courses.read'), grant('progress.write')],
            },
          }
        : apiError('REAUTH_REQUIRED', 403),
  })
  await renderWithProviders(<FamilyPage userId={parent.id} />)
  expect(
    await screen.findByText('Aucun enfant n’est rattaché à ton compte.'),
  ).toBeTruthy()
  const code = screen.getByLabelText(/^Code d’invitation/)
  await userEvent.type(code, 'nope')
  await userEvent.click(screen.getByRole('button', { name: 'Rattacher' }))
  expect(await screen.findByText(/Ce code est invalide/)).toBeTruthy()
  await userEvent.clear(code)
  await userEvent.type(code, 'ABCD-EFGH')
  await userEvent.click(screen.getByRole('button', { name: 'Rattacher' }))
  expect(
    await screen.findByText('Louve est rattaché à ton compte.'),
  ).toBeTruthy()
  const card = await screen.findByRole('region', { name: 'Louve' })
  expect(within(card).getByText('louve · 11 ans')).toBeTruthy()
  // Features that need another one wait for it.
  expect(
    within(card).getByRole('switch', { name: 'Matériel des projets' }),
  ).toHaveProperty('disabled', true)
  expect(
    within(card).getByText('Ouvre d’abord : Projets et Inventaire.'),
  ).toBeTruthy()
  // The assistant waits for a keyring key on the server (assistant.test).
  expect(
    await within(card).findByText(/L’assistant est indisponible/),
  ).toBeTruthy()

  await userEvent.click(
    within(card).getByRole('switch', { name: 'Parcours et leçons' }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Confirme ton mot de passe',
  })
  const password = within(dialog).getByLabelText(/^Mot de passe/)
  await userEvent.type(password, 'wrong')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Confirmer' }),
  )
  expect(await within(dialog).findByText(/incorrect/)).toBeTruthy()
  await userEvent.clear(password)
  await userEvent.type(password, 'secret')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Confirmer' }),
  )
  await vi.waitFor(() =>
    expect(
      within(card).getByRole('switch', { name: 'Parcours et leçons' }),
    ).toHaveProperty('checked', true),
  )
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const patches = api.calls.filter(({ method }) => method === 'PATCH')
  expect(patches.at(-1)?.body).toEqual({
    grant: [
      { code: 'courses.read', mode: 'AUTONOMOUS' },
      { code: 'progress.write', mode: 'AUTONOMOUS' },
    ],
  })
})

it('forgets a cancelled reconfirmation, even when it answers late', async () => {
  let answer: (reply: { body: unknown }) => void = () => undefined
  const api = mockApi({
    ...assistantRoutes,
    'GET /children': { body: [child] },
    [`GET /children/${child.id}/journal`]: emptyJournal,
    [`GET /children/${child.id}/print-launches`]: emptyJournal,
    [`GET /children/${child.id}/devices`]: { body: [] },
    'POST /auth/reconfirm': ({ body }) =>
      (body as { password: string }).password === 'wrong'
        ? apiError('INVALID_CREDENTIALS', 401)
        : new Promise((resolve) => {
            answer = resolve
          }),
    [`PATCH /children/${child.id}/privileges`]: apiError(
      'REAUTH_REQUIRED',
      403,
    ),
  })
  await renderWithProviders(<FamilyPage userId={parent.id} />)
  const card = await screen.findByRole('region', { name: 'Louve' })
  const open = async () => {
    await userEvent.click(
      within(card).getByRole('switch', { name: 'Parcours et leçons' }),
    )
    return screen.findByRole('dialog')
  }
  let dialog = await open()
  await userEvent.type(within(dialog).getByLabelText(/^Mot de passe/), 'wrong')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Confirmer' }),
  )
  expect(await within(dialog).findByText(/incorrect/)).toBeTruthy()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // Opened again: no former error, no former password.
  dialog = await open()
  expect(within(dialog).queryByText(/incorrect/)).toBeNull()
  expect(within(dialog).getByLabelText(/^Mot de passe/)).toHaveProperty(
    'value',
    '',
  )
  await userEvent.type(within(dialog).getByLabelText(/^Mot de passe/), 'slow')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Confirmer' }),
  )
  await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const patches = () =>
    api.calls.filter(({ method }) => method === 'PATCH').length
  const before = patches()
  answer({ body: { until: at } })
  await vi.waitFor(() =>
    expect(
      api.calls.filter(({ path }) => path === '/auth/reconfirm'),
    ).toHaveLength(2),
  )
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(patches()).toBe(before)
})

it('closes a feature with its extras, and lifts a removal of its own', async () => {
  let current = {
    ...child,
    privileges: [grant('inventory.read'), grant('inventory.write')],
    blocks: [{ code: 'projects.read', by: 'Papa', mine: true }],
  }
  const api = mockApi({
    ...assistantRoutes,
    'GET /children': () => ({ body: [current] }),
    [`GET /children/${child.id}/journal`]: emptyJournal,
    [`GET /children/${child.id}/print-launches`]: emptyJournal,
    [`GET /children/${child.id}/devices`]: {
      body: [
        {
          id: parent.id,
          name: 'Tablette',
          createdAt: at,
          lastUsedAt: at,
          current: false,
        },
      ],
    },
    [`DELETE /children/${child.id}/devices/${parent.id}`]: { status: 204 },
    [`PATCH /children/${child.id}/privileges`]: () => {
      current = { ...current, privileges: [] }
      return { body: current }
    },
    [`DELETE /children/${child.id}/privileges/projects.read/block`]: () => {
      current = { ...current, blocks: [] }
      return { body: current }
    },
    [`POST /children/${child.id}/invitations`]: apiError('GUARDIAN_LIMIT', 409),
  })
  await renderWithProviders(<FamilyPage userId={parent.id} />)
  const card = await screen.findByRole('region', { name: 'Louve' })
  expect(within(card).getByText(/Tu as retiré ce droit/)).toBeTruthy()
  await userEvent.click(
    within(card).getByRole('switch', { name: 'Inventaire' }),
  )
  await vi.waitFor(() =>
    expect(api.calls.find(({ method }) => method === 'PATCH')?.body).toEqual({
      revoke: ['inventory.read', 'inventory.write'],
    }),
  )
  await userEvent.click(
    within(card).getByRole('button', { name: 'Lever mon retrait' }),
  )
  await vi.waitFor(() =>
    expect(within(card).queryByText(/Tu as retiré ce droit/)).toBeNull(),
  )
  await userEvent.click(
    within(card).getByRole('button', { name: 'Inviter un second parent' }),
  )
  expect(
    await within(card).findByText('Ce compte a déjà deux parents liés.'),
  ).toBeTruthy()
  await userEvent.click(
    within(card).getByRole('button', { name: 'Révoquer l’appareil Tablette' }),
  )
  await vi.waitFor(() =>
    expect(
      api.calls.some(
        ({ method, path }) => method === 'DELETE' && path.includes('/devices/'),
      ),
    ).toBe(true),
  )
})

it('shows the block of the other parent and corrects the birth month', async () => {
  const blocked = {
    ...child,
    age: null,
    guardians: [...child.guardians, { id: learner.id, displayName: 'Maman' }],
    privileges: [grant('projects.read')],
    blocks: [{ code: 'inventory.read', by: 'Maman', mine: false }],
  }
  const api = mockApi({
    ...assistantRoutes,
    'GET /children': { body: [blocked] },
    [`GET /children/${child.id}/journal`]: {
      [`GET /children/${child.id}/print-launches`]: emptyJournal,
      body: {
        entries: [
          {
            id: parent.id,
            type: 'REVOKED',
            code: 'inventory.read',
            mode: null,
            actor: 'Maman',
            at,
          },
          {
            id: learner.id,
            type: 'USED_DENIED',
            code: 'courses.read',
            mode: null,
            actor: null,
            at,
          },
        ],
        hasMore: true,
      },
    },
    [`GET /children/${child.id}/devices`]: { body: [] },
    [`PUT /children/${child.id}/birth`]: { body: { ...blocked, age: 9 } },
  })
  await renderWithProviders(<FamilyPage userId={parent.id} />)
  const card = await screen.findByRole('region', { name: 'Louve' })
  expect(within(card).getByText('louve · Âge à confirmer')).toBeTruthy()
  expect(
    within(card).getByText(
      'Maman a retiré ce droit : lui seul peut lever son retrait.',
    ),
  ).toBeTruthy()
  expect(
    within(card).getByRole('switch', { name: 'Inventaire' }),
  ).toHaveProperty('disabled', true)
  // Two parents: no invitation for a third.
  expect(
    within(card).queryByRole('button', { name: 'Inviter un second parent' }),
  ).toBeNull()
  expect(
    await within(card).findByText('Voir l’inventaire retiré par Maman'),
  ).toBeTruthy()
  expect(
    within(card).getByText('Lire les leçons refusé à l’usage'),
  ).toBeTruthy()
  await userEvent.click(
    within(card).getByRole('button', { name: 'Page suivante' }),
  )
  await userEvent.selectOptions(
    within(card).getByLabelText(/^Année de naissance/),
    String(birthYears()[6]),
  )
  await userEvent.selectOptions(
    within(card).getByLabelText(/^Mois de naissance/),
    '3',
  )
  await userEvent.click(
    within(card).getByRole('button', { name: 'Enregistrer' }),
  )
  expect(await within(card).findByText('louve · 9 ans')).toBeTruthy()
  expect(api.calls.find(({ method }) => method === 'PUT')?.body).toEqual({
    year: birthYears()[6],
    month: 3,
  })
})

it('shows the child what its parents see', async () => {
  mockApi({
    'GET /me/oversight': {
      body: {
        guardians: [{ displayName: 'Papa' }, { displayName: 'Maman' }],
        privileges: [grant('courses.read')],
      },
    },
    'GET /me/print-launches': {
      body: {
        entries: [
          { id: learner.id, filename: 'boite.stl', adult: 'Papa', at },
          { id: parent.id, filename: 'cube.stl', adult: null, at },
        ],
        hasMore: false,
      },
    },
    'GET /me/journal': {
      body: {
        entries: [
          {
            id: parent.id,
            type: 'GRANTED',
            code: 'courses.read',
            mode: 'AUTONOMOUS',
            actor: 'Papa',
            at,
          },
        ],
        hasMore: false,
      },
    },
  })
  await renderWithProviders(<TransparencyPage userId={learner.id} />)
  expect(await screen.findByText('Tes parents : Papa et Maman')).toBeTruthy()
  expect(screen.getByText('Lire les leçons')).toBeTruthy()
  expect(
    await screen.findByText('Lire les leçons ouvert par Papa'),
  ).toBeTruthy()
  // The journal « who started » (T8), as its parents read it.
  expect(
    await screen.findByText('Papa a lancé l’impression de « boite.stl ».'),
  ).toBeTruthy()
  expect(
    screen.getByText(
      'Un adulte (compte supprimé) a lancé l’impression de « cube.stl ».',
    ),
  ).toBeTruthy()
})

it('tells the child that nothing is open yet', async () => {
  mockApi({
    'GET /me/oversight': {
      body: { guardians: [{ displayName: 'Papa' }], privileges: [] },
    },
    'GET /me/journal': emptyJournal,
    'GET /me/print-launches': emptyJournal,
  })
  await renderWithProviders(<TransparencyPage userId={learner.id} />)
  expect(
    await screen.findByText('Rien n’est encore ouvert. Demande à ton parent.'),
  ).toBeTruthy()
  expect(
    await screen.findByText('Aucun changement pour l’instant.'),
  ).toBeTruthy()
})

it('retries the reads of the family page that failed', async () => {
  const fail = () => {
    let calls = 0
    return () => (++calls === 1 ? apiError('DATABASE_UNAVAILABLE', 503) : null)
  }
  const children = fail()
  const devices = fail()
  const journal = fail()
  mockApi({
    ...assistantRoutes,
    'GET /children': () =>
      children() ?? {
        body: [{ ...child, privileges: [grant('inventory.read')] }],
      },
    [`GET /children/${child.id}/devices`]: () => devices() ?? { body: [] },
    [`GET /children/${child.id}/journal`]: () => journal() ?? emptyJournal,
    [`GET /children/${child.id}/print-launches`]: emptyJournal,
    [`PATCH /children/${child.id}/privileges`]: apiError(
      'REAUTH_REQUIRED',
      403,
    ),
  })
  await renderWithProviders(<FamilyPage userId={parent.id} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Réessayer' }),
  )
  const card = await screen.findByRole('region', { name: 'Louve' })
  for (const button of await within(card).findAllByRole('button', {
    name: 'Réessayer',
  }))
    await userEvent.click(button)
  expect(
    await within(card).findByText('Aucun changement pour l’instant.'),
  ).toBeTruthy()
  // An extra asks the password too; cancelling keeps it closed.
  await userEvent.click(
    within(card).getByRole('switch', { name: 'Modifier l’inventaire' }),
  )
  const dialog = await screen.findByRole('dialog')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await userEvent.click(
    within(card).getByRole('switch', { name: 'Modifier l’inventaire' }),
  )
  await screen.findByRole('dialog')
  await userEvent.keyboard('{Escape}')
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('retries the pages of the operator and of the child', async () => {
  let pending = 0
  let oversight = 0
  mockApi({
    'GET /accounts/pending': () =>
      ++pending === 1 ? apiError('DATABASE_UNAVAILABLE', 503) : { body: [] },
    'GET /me/oversight': () =>
      ++oversight === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: { guardians: [], privileges: [] } },
    'GET /me/journal': emptyJournal,
    'GET /me/print-launches': emptyJournal,
    'GET /settings/agent': agentSettings,
  })
  await renderWithProviders(<ApprovalsPage userId={parent.id} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Réessayer' }),
  )
  expect(
    await screen.findByText('Aucun compte n’attend de validation.'),
  ).toBeTruthy()
  cleanup()
  await renderWithProviders(<TransparencyPage userId={learner.id} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Réessayer' }),
  )
  expect(
    await screen.findByText('Rien n’est encore ouvert. Demande à ton parent.'),
  ).toBeTruthy()
})

it('reports a code that cannot be issued, and links an adult to its family', async () => {
  mockApi({
    'GET /me': { body: pendingChild },
    'POST /me/invitation': apiError('DATABASE_UNAVAILABLE', 503),
  })
  await renderWithProviders(<SessionGate />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Afficher mon code' }),
  )
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  cleanup()
  mockApi({
    'GET /me': { body: { ...parent, operator: false } },
    'GET /info': { body: { name: 'Prométhée', apiVersion: 1 } },
    'GET /paths': { body: [] },
    'GET /me/learning-history': emptyJournal,
    'GET /me/resume': { body: { resume: null } },
    'GET /me/photo': { body: { image: null } },
    'GET /auth/devices': { body: [] },
  })
  await renderWithProviders(<SessionGate />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
  const dialog = screen.getByRole('dialog')
  expect(
    within(dialog).getByRole('link', { name: 'Famille et droits' }),
  ).toBeTruthy()
  expect(
    within(dialog).queryByRole('link', { name: 'Comptes à valider' }),
  ).toBeNull()
})

it('reports the refusals of the family page', async () => {
  const current = {
    ...child,
    privileges: [grant('inventory.read')],
  }
  mockApi({
    ...assistantRoutes,
    'GET /children': { body: [current] },
    [`GET /children/${child.id}/journal`]: emptyJournal,
    [`GET /children/${child.id}/print-launches`]: emptyJournal,
    [`GET /children/${child.id}/devices`]: {
      body: [
        {
          id: parent.id,
          name: 'Tablette',
          createdAt: at,
          lastUsedAt: at,
          current: false,
        },
      ],
    },
    [`DELETE /children/${child.id}/devices/${parent.id}`]: apiError(
      'NOT_FOUND',
      404,
    ),
    [`PATCH /children/${child.id}/privileges`]: apiError(
      'PRIVILEGE_BLOCKED',
      409,
      { privilege: 'inventory.write' },
    ),
    [`PUT /children/${child.id}/birth`]: apiError('INVALID_REQUEST', 400),
    [`POST /children/${child.id}/invitations`]: {
      body: { code: 'WXYZ-2345', expiresAt: at },
    },
  })
  await renderWithProviders(<FamilyPage userId={parent.id} />)
  const card = await screen.findByRole('region', { name: 'Louve' })
  await userEvent.click(
    within(card).getByRole('switch', { name: 'Modifier l’inventaire' }),
  )
  expect(
    await within(card).findByText(/L’autre parent a retiré ce droit/),
  ).toBeTruthy()
  await userEvent.selectOptions(
    within(card).getByLabelText(/^Année de naissance/),
    String(birthYears()[6]),
  )
  await userEvent.selectOptions(
    within(card).getByLabelText(/^Mois de naissance/),
    '3',
  )
  await userEvent.click(
    within(card).getByRole('button', { name: 'Enregistrer' }),
  )
  expect(await within(card).findByText('La demande est invalide.')).toBeTruthy()
  await userEvent.click(
    within(card).getByRole('button', { name: 'Inviter un second parent' }),
  )
  expect(await within(card).findByText('Code : WXYZ-2345')).toBeTruthy()
  await userEvent.click(
    within(card).getByRole('button', { name: 'Révoquer l’appareil Tablette' }),
  )
  expect(
    await within(card).findByText('La ressource est introuvable.'),
  ).toBeTruthy()
})
