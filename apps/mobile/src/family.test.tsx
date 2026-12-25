import {
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native'
import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@promethee/api-client'
import { App } from './App'
import { forgetPrivilege, missingPrivilege } from './privileges'
import {
  accountReads,
  apiError,
  device,
  deviceToken,
  homeReads,
  info,
  mockApi,
  parentProfile,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
} from './test/api'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

afterEach(() => jest.restoreAllMocks())

const at = '2026-12-25T10:00:00.000Z'
const child = {
  id: profile.id,
  displayName: 'Louve',
  username: 'louve',
  age: 11,
  guardians: [{ id: parentProfile.id, displayName: 'Papa' }],
  privileges: [] as object[],
  blocks: [] as object[],
}
const grant = (code: string) => ({
  code,
  mode: 'AUTONOMOUS',
  grantedAt: at,
  grantedBy: 'Papa',
})
const emptyJournal = { body: { entries: [], hasMore: false } }

async function openAccount() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
}

it('lets a parent claim a child and open a feature after its password', async () => {
  let children: (typeof child)[] = []
  let confirmed = false
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: parentProfile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': resume,
    'GET /accounts/pending': { body: [] },
    'GET /children': () => ({ body: children }),
    'POST /guardianship/claims': ({ body }) => {
      if ((body as { code: string }).code !== 'ABCD-EFGH')
        return apiError('INVALID_INVITATION', 400)
      children = [child]
      return { body: child }
    },
    [`GET /children/${child.id}/journal`]: emptyJournal,
    [`GET /children/${child.id}/devices`]: {
      body: [{ ...device, current: false, name: 'Tablette' }],
    },
    [`DELETE /children/${child.id}/devices/${device.id}`]: { status: 204 },
    [`POST /children/${child.id}/invitations`]: {
      body: { code: 'WXYZ-2345', expiresAt: at },
    },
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
  await openAccount()
  expect(await screen.findByText('Appareils connectés')).toBeOnTheScreen()
  await fireEvent.press(
    screen.getByRole('link', { name: /^Comptes à valider/ }),
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Retour' }))
  await fireEvent.press(
    await screen.findByRole('link', { name: /^Famille et droits/ }),
  )
  expect(
    await screen.findByText('Aucun enfant n’est rattaché à ton compte.'),
  ).toBeOnTheScreen()
  const code = screen.getByLabelText('Code d’invitation')
  await fireEvent.changeText(code, 'nope')
  await fireEvent.press(screen.getByRole('button', { name: 'Rattacher' }))
  expect(await screen.findByText(/Ce code est invalide/)).toBeOnTheScreen()
  await fireEvent.changeText(code, 'ABCD-EFGH')
  await fireEvent.press(screen.getByRole('button', { name: 'Rattacher' }))
  expect(
    await screen.findByText('Louve est rattaché à ton compte.'),
  ).toBeOnTheScreen()
  expect(await screen.findByText('louve · 11 ans')).toBeOnTheScreen()
  expect(
    screen.getByRole('checkbox', { name: 'Matériel des projets' }),
  ).toBeDisabled()
  expect(
    screen.getByRole('checkbox', {
      name: 'Palier 1 · Discuter avec l’assistant',
    }),
  ).toBeDisabled()

  await fireEvent.press(
    screen.getByRole('checkbox', { name: 'Parcours et leçons' }),
  )
  const password = await screen.findByLabelText('Mot de passe')
  await fireEvent.changeText(password, 'wrong')
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer' }))
  expect(await screen.findByText(/mot de passe incorrect/)).toBeOnTheScreen()
  await fireEvent.changeText(password, 'secret')
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer' }))
  expect(
    await screen.findByRole('checkbox', { name: 'Parcours et leçons' }),
  ).toBeChecked()
  expect(
    sentTo(calls, 'PATCH', `/children/${child.id}/privileges`).at(-1)?.body,
  ).toEqual({
    grant: [
      { code: 'courses.read', mode: 'AUTONOMOUS' },
      { code: 'progress.write', mode: 'AUTONOMOUS' },
    ],
  })

  await fireEvent.press(
    screen.getByRole('button', { name: 'Inviter un second parent' }),
  )
  expect(await screen.findByText(/Code : WXYZ-2345/)).toBeOnTheScreen()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Révoquer l’appareil Tablette' }),
  )
  expect(
    sentTo(calls, 'DELETE', `/children/${child.id}/devices/${device.id}`),
  ).toHaveLength(1)
}, 30_000)

it('shows the blocks and closes a feature with its extras', async () => {
  let current = {
    ...child,
    age: null,
    guardians: [...child.guardians, { id: device.id, displayName: 'Maman' }],
    privileges: [grant('inventory.read'), grant('inventory.write')],
    blocks: [
      { code: 'projects.read', by: 'Papa', mine: true },
      { code: 'library.read', by: 'Maman', mine: false },
    ],
  }
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: parentProfile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': resume,
    'GET /children': () => ({ body: [current] }),
    [`GET /children/${child.id}/journal`]: {
      body: {
        entries: [
          {
            id: device.id,
            type: 'USED_DENIED',
            code: 'courses.read',
            mode: null,
            actor: null,
            at,
          },
        ],
        hasMore: false,
      },
    },
    [`GET /children/${child.id}/devices`]: { body: [] },
    [`PATCH /children/${child.id}/privileges`]: () => {
      current = { ...current, privileges: [] }
      return { body: current }
    },
    [`DELETE /children/${child.id}/privileges/projects.read/block`]: () => {
      current = {
        ...current,
        blocks: current.blocks.filter(({ mine }) => !mine),
      }
      return { body: current }
    },
  })
  await openAccount()
  await fireEvent.press(
    await screen.findByRole('link', { name: /^Famille et droits/ }),
  )
  expect(await screen.findByText('louve · Âge à confirmer')).toBeOnTheScreen()
  expect(
    screen.getByText(
      'Maman a retiré ce droit : lui seul peut lever son retrait.',
    ),
  ).toBeOnTheScreen()
  expect(
    screen.getByRole('checkbox', { name: 'Bibliothèque de fichiers' }),
  ).toBeDisabled()
  expect(
    screen.queryByRole('button', { name: 'Inviter un second parent' }),
  ).toBeNull()
  expect(
    await screen.findByText('Lire les leçons refusé à l’usage'),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Inventaire' }))
  expect(
    await screen.findByRole('checkbox', { name: 'Inventaire' }),
  ).not.toBeChecked()
  expect(
    sentTo(calls, 'PATCH', `/children/${child.id}/privileges`)[0]?.body,
  ).toEqual({ revoke: ['inventory.read', 'inventory.write'] })
  await fireEvent.press(
    screen.getByRole('button', { name: 'Lever mon retrait' }),
  )
  expect(
    await screen.findByText(
      'Maman a retiré ce droit : lui seul peut lever son retrait.',
    ),
  ).toBeOnTheScreen()
  expect(screen.queryByText(/Tu as retiré ce droit/)).toBeNull()
}, 30_000)

it('lets the operator approve or refuse an adult', async () => {
  const pending = [
    { id: device.id, displayName: 'Maman', email: 'maman@x.fr', createdAt: at },
  ]
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: parentProfile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': resume,
    'GET /accounts/pending': () => ({ body: pending }),
    [`POST /accounts/${device.id}/approval`]: () => {
      pending.pop()
      return { status: 204 }
    },
  })
  await openAccount()
  await fireEvent.press(
    await screen.findByRole('link', { name: /^Comptes à valider/ }),
  )
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Valider le compte de Maman' }),
  )
  expect(
    await screen.findByText('Aucun compte n’attend de validation.'),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', `/accounts/${device.id}/approval`)).toHaveLength(
    1,
  )
})

it('shows the child what its parents see, without the devices', async () => {
  mockApi({
    'GET /info': info,
    'GET /me': { body: { ...profile, privileges: ['courses.read'] } },
    ...homeReads,
    'GET /me/resume': resume,
    'GET /me/oversight': {
      body: {
        guardians: [{ displayName: 'Papa' }],
        privileges: [grant('courses.read')],
      },
    },
    'GET /me/journal': emptyJournal,
  })
  await openAccount()
  expect(await screen.findByText('Profil enfant')).toBeOnTheScreen()
  expect(screen.queryByText('Appareils connectés')).toBeNull()
  await fireEvent.press(
    screen.getByRole('link', { name: /^Ce que voient tes parents/ }),
  )
  expect(await screen.findByText('Tes parents : Papa')).toBeOnTheScreen()
  expect(screen.getByText('• Lire les leçons')).toBeOnTheScreen()
  expect(
    await screen.findByText('Aucun changement pour l’instant.'),
  ).toBeOnTheScreen()
})

it('asks a linked parent to sign the device of a child in', async () => {
  secureStore.delete('promethee.device')
  const calls = mockApi({
    'GET /info': info,
    'POST /auth/devices': ({ body }) =>
      (body as { guardian?: object }).guardian
        ? { status: 201, body: { device, token: deviceToken, profile } }
        : apiError('GUARDIAN_REQUIRED', 403),
    ...homeReads,
    'GET /me/resume': resume,
    'GET /me/photo': { body: { image: null } },
  })
  await render(<App server={server} retry={false} />)
  await fireEvent.changeText(
    await screen.findByLabelText('E-mail ou identifiant'),
    'louve',
  )
  await fireEvent.changeText(screen.getByLabelText('Mot de passe'), 'secret')
  await fireEvent.press(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /Un parent lié à ce compte/,
  )
  await fireEvent.changeText(screen.getByLabelText('Mot de passe'), 'secret')
  await fireEvent.changeText(
    screen.getByLabelText('Adresse e-mail du parent'),
    'papa@example.com',
  )
  await fireEvent.changeText(
    screen.getByLabelText('Mot de passe du parent'),
    'parent secret',
  )
  await fireEvent.press(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findByText('Bonjour Louve !')).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', '/auth/devices').at(-1)?.body).toEqual({
    username: 'louve',
    password: 'secret',
    deviceName: 'Téléphone Android',
    guardian: { email: 'papa@example.com', password: 'parent secret' },
  })
})

it('drops the reads of a privilege the API refuses', async () => {
  const queries = new QueryClient()
  const refused = new ApiError('PRIVILEGE_REQUIRED', 403, {
    privilege: 'inventory.read',
  })
  expect(missingPrivilege(refused)).toBe('inventory.read')
  expect(missingPrivilege(new ApiError('FORBIDDEN', 403))).toBeNull()
  expect(
    missingPrivilege(new ApiError('PRIVILEGE_REQUIRED', 403, { privilege: 1 })),
  ).toBeNull()
  queries.setQueryData(['inventory', 'u', 'list'], { items: [] })
  queries.setQueryData(['projects', 'u', 1], { projects: [] })
  const observed = queries.getQueryCache().build(queries, {
    queryKey: ['inventory-item', 'u', 'i'],
  })
  observed.setData({ id: 'i' })
  jest.spyOn(observed, 'getObserversCount').mockReturnValue(1)
  forgetPrivilege(queries, 'inventory.read')
  expect(queries.getQueryData(['inventory', 'u', 'list'])).toBeUndefined()
  expect(
    queries.getQueryCache().find({ queryKey: ['inventory', 'u', 'list'] }),
  ).toBeUndefined()
  // Still on screen: kept, without its data.
  expect(observed.state.data).toBeUndefined()
  expect(queries.getQueryData(['projects', 'u', 1])).toEqual({ projects: [] })
  forgetPrivilege(queries, 'ai.chat')
  expect(queries.getQueryData(['projects', 'u', 1])).toEqual({ projects: [] })
  // No garbage-collection timer outlives the test.
  queries.clear()
})

it('tells the child to ask its parent, and reloads its profile', async () => {
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: { ...profile, privileges: [] } },
    'GET /me/learning-history': apiError('PRIVILEGE_REQUIRED', 403, {
      privilege: 'courses.read',
    }),
    'GET /me/rewards': apiError('PRIVILEGE_REQUIRED', 403, {
      privilege: 'skills.read',
    }),
    'GET /paths': apiError('PRIVILEGE_REQUIRED', 403, {
      privilege: 'courses.read',
    }),
    'GET /me/resume': apiError('PRIVILEGE_REQUIRED', 403, {
      privilege: 'courses.read',
    }),
  })
  await render(<App server={server} retry={false} />)
  const alerts = await screen.findAllByText(/^Demande à ton parent/)
  expect(alerts.length).toBeGreaterThan(0)
  expect(
    within(alerts[0]!.parent!).getByText(/^Demande à ton parent/),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', '/me').length).toBeGreaterThan(1)
})
