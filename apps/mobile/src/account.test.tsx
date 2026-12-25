import { Appearance } from 'react-native'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { App } from './App'
import {
  apiError,
  device,
  info,
  mockApi,
  parentProfile,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
  homeReads,
  accountReads,
} from './test/api'
import { id } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

afterEach(() => jest.restoreAllMocks())

const tablet = {
  ...device,
  id: id(7),
  name: 'Tablette du salon',
  createdAt: '2026-12-01T10:00:00.000Z',
  lastUsedAt: '2026-12-20T10:00:00.000Z',
  current: false,
}

function accountServer(overrides: Record<string, unknown> = {}) {
  return mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': resume,
    'GET /auth/devices': { body: [device, tablet] },
    [`DELETE /auth/devices/${tablet.id}`]: { status: 204 },
    ...overrides,
  } as Parameters<typeof mockApi>[0])
}

async function openAccount() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
}

it('shows the profile with its photo, or its initial', async () => {
  accountServer({ 'GET /me/photo': { body: { image: 'aGVsbG8gd29ybGQ=' } } })
  await openAccount()
  expect(await screen.findByTestId('profile-photo')).toHaveProp('source', {
    uri: 'data:image/jpeg;base64,aGVsbG8gd29ybGQ=',
  })
  expect(screen.getByRole('header', { name: 'Louve' })).toBeOnTheScreen()
  expect(screen.getByText('Profil enfant')).toBeOnTheScreen()
  expect(
    screen.getByText('La photo de profil se change sur le site.'),
  ).toBeOnTheScreen()
})

it('shows the initial without a photo', async () => {
  accountServer()
  await openAccount()
  // Decorative, as the photo: the name follows.
  expect(
    await screen.findByText('L', { includeHiddenElements: true }),
  ).toBeOnTheScreen()
  expect(screen.queryByTestId('profile-photo')).toBeNull()
})

it('changes the theme, kept for the next launch', async () => {
  const scheme = jest.spyOn(Appearance, 'setColorScheme')
  accountServer()
  await openAccount()
  await fireEvent.press(await screen.findByRole('radio', { name: 'Sombre' }))
  expect(scheme).toHaveBeenLastCalledWith('dark')
  expect(screen.getByRole('radio', { name: 'Sombre' })).toBeChecked()
  expect(secureStore.get('promethee.theme')).toBe('dark')
  await fireEvent.press(screen.getByRole('radio', { name: 'Système' }))
  expect(scheme).toHaveBeenLastCalledWith('unspecified')
  expect(secureStore.get('promethee.theme')).toBe('system')
})

it('applies the theme kept at launch', async () => {
  const scheme = jest.spyOn(Appearance, 'setColorScheme')
  secureStore.set('promethee.theme', 'light')
  accountServer()
  await openAccount()
  expect(await screen.findByRole('radio', { name: 'Clair' })).toBeChecked()
  expect(scheme).toHaveBeenCalledWith('light')
})

it('revokes another device, and lets this one sign out', async () => {
  const calls = accountServer({ 'GET /me': { body: parentProfile } })
  await openAccount()
  expect(await screen.findByText('Tablette du salon')).toBeOnTheScreen()
  expect(screen.getByText('Cet appareil')).toBeOnTheScreen()
  expect(
    screen.getByText('Ajouté le 1 déc. 2026 · utilisé le 20 déc. 2026'),
  ).toBeOnTheScreen()
  // This device is revoked by signing out, not from the list.
  expect(
    screen.getByText(
      'Pour révoquer cet appareil, déconnecte-le : sa clé est révoquée et oubliée.',
    ),
  ).toBeOnTheScreen()
  expect(
    screen.queryByRole('button', {
      name: `Révoquer l’appareil ${device.name}`,
    }),
  ).toBeNull()

  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Révoquer l’appareil Tablette du salon',
    }),
  )
  expect(
    await screen.findByText('L’appareil Tablette du salon est révoqué.'),
  ).toBeOnTheScreen()
  expect(screen.queryByText('Tablette du salon')).toBeNull()
  expect(sentTo(calls, 'DELETE', `/auth/devices/${tablet.id}`)).toHaveLength(1)
  expect(sentTo(calls, 'GET', '/auth/devices')).toHaveLength(1)
})

it('reads the devices again when a revocation fails', async () => {
  const calls = accountServer({
    'GET /me': { body: parentProfile },
    [`DELETE /auth/devices/${tablet.id}`]: apiError('NOT_FOUND', 404),
  })
  await openAccount()
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Révoquer l’appareil Tablette du salon',
    }),
  )
  expect(
    await screen.findByText('La ressource est introuvable.'),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', '/auth/devices')).toHaveLength(2)
})

it('tells when no device is connected', async () => {
  accountServer({
    'GET /me': { body: parentProfile },
    'GET /auth/devices': { body: [] },
  })
  await openAccount()
  expect(
    await screen.findByText('Aucun appareil mobile n’est connecté.'),
  ).toBeOnTheScreen()
})
