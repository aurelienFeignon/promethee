import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { Linking } from 'react-native'
import { App } from './App'
import {
  accessToken,
  apiError,
  device,
  deviceToken,
  info,
  mockApi,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  homeReads,
  accountReads,
} from './test/api'
import { itAcrossScreens } from './test/workshop'

const token = accessToken(Math.floor(Date.now() / 1000) + 3600)
const stored = (key: string) => {
  const value = secureStore.get(`promethee.${key}`)
  return value === undefined ? undefined : (JSON.parse(value) as unknown)
}

beforeEach(() => secureStore.clear())

/** The Access WebView reached the API page and posted the cookie. */
async function passAccess(accessTokenValue: string | null = token) {
  const webview = await screen.findByTestId('access-webview')
  expect(webview.props.source).toEqual({ uri: server + '/api/v1/info' })
  await fireEvent(webview, 'message', {
    nativeEvent: {
      url: server + '/api/v1/info',
      data: JSON.stringify({ accessToken: accessTokenValue }),
    },
  })
}

function signedIn(issuedAt = Date.now()) {
  secureStore.set(
    'promethee.access',
    JSON.stringify({ token, expiresAt: Date.now() + 3600_000 }),
  )
  secureStore.set(
    'promethee.device',
    JSON.stringify({ id: device.id, token: deviceToken, issuedAt }),
  )
}

// Walks from the Access check to sign-in, home and the account.
itAcrossScreens(
  'connects a device from the first launch to the resume card, then signs out',
  async () => {
    const calls = mockApi({
      'GET /info': info,
      'POST /auth/devices': {
        status: 201,
        body: { device, token: deviceToken, profile },
      },
      ...homeReads,
      ...accountReads,
      'GET /me/resume': resume,
      [`DELETE /auth/devices/${device.id}`]: { status: 204 },
    })
    await render(<App server={server} retry={false} />)

    expect(
      await screen.findByRole('header', { name: 'Contrôle d’accès' }),
    ).toBeOnTheScreen()
    // A message from another page is ignored.
    const webview = screen.getByTestId('access-webview')
    await fireEvent(webview, 'message', {
      nativeEvent: {
        url: 'https://team.cloudflareaccess.com/',
        data: JSON.stringify({ accessToken: token }),
      },
    })
    expect(calls).toHaveLength(0)
    await passAccess()

    expect(
      await screen.findByRole('header', { name: 'Connecter cet appareil' }),
    ).toBeOnTheScreen()
    expect(calls[0]!.headers['cf-access-token']).toBe(token)
    expect(stored('access')).toMatchObject({ token })
    await fireEvent.changeText(
      screen.getByLabelText('E-mail ou identifiant'),
      'louve@example.com',
    )
    await fireEvent.changeText(screen.getByLabelText('Mot de passe'), 'secret')
    await fireEvent.changeText(
      screen.getByLabelText('Nom de cet appareil'),
      'Pixel de Louve',
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Se connecter' }))

    expect(await screen.findByText('Bonjour Louve !')).toBeOnTheScreen()
    expect(calls[1]).toMatchObject({
      method: 'POST',
      path: '/auth/devices',
      body: {
        email: 'louve@example.com',
        password: 'secret',
        deviceName: 'Pixel de Louve',
      },
    })
    expect(calls[1]!.headers.authorization).toBeUndefined()
    expect(stored('device')).toMatchObject({
      id: device.id,
      token: deviceToken,
    })
    expect(await screen.findByText('Tracer un rectangle')).toBeOnTheScreen()
    expect(screen.getByText('Étape 3 sur 6 · 15 minutes')).toBeOnTheScreen()
    expect(
      screen.getByRole('progressbar', { name: 'Étape 3 sur 6' }),
    ).toBeOnTheScreen()
    expect(calls.at(-1)!.headers.authorization).toBe(`Bearer ${deviceToken}`)

    await fireEvent.press(screen.getByRole('button', { name: 'Mon compte' }))
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Se déconnecter' }),
    )
    expect(
      await screen.findByRole('header', { name: 'Connecter cet appareil' }),
    ).toBeOnTheScreen()
    expect(calls.at(-1)).toMatchObject({
      method: 'DELETE',
      path: `/auth/devices/${device.id}`,
      headers: { authorization: `Bearer ${deviceToken}` },
    })
    expect(stored('device')).toBeUndefined()
  },
)

it('resumes a stored connection and rotates an old key', async () => {
  signedIn(Date.now() - 31 * 24 * 60 * 60 * 1000)
  const next = 'b'.repeat(64)
  const calls = mockApi({
    'GET /info': info,
    'POST /auth/devices/current/token': { body: { device, token: next } },
    'GET /me': { body: profile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': { body: { resume: null } },
  })
  await render(<App server={server} retry={false} />)
  expect(await screen.findByText('Bonjour Louve !')).toBeOnTheScreen()
  expect(
    await screen.findByText(/Rien à reprendre pour l’instant/),
  ).toBeOnTheScreen()
  expect(calls[1]!.headers.authorization).toBe(`Bearer ${deviceToken}`)
  expect(calls[2]!.headers.authorization).toBe(`Bearer ${next}`)
  expect(stored('device')).toMatchObject({ token: next })
})

it('keeps the old key when the rotation reply is lost', async () => {
  signedIn(Date.now() - 31 * 24 * 60 * 60 * 1000)
  const calls = mockApi({
    'GET /info': info,
    'POST /auth/devices/current/token': () => {
      throw new TypeError('connection reset')
    },
    'GET /me': { body: profile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': { body: { resume: null } },
  })
  await render(<App server={server} retry={false} />)
  expect(await screen.findByText('Bonjour Louve !')).toBeOnTheScreen()
  expect(calls.at(-1)!.headers.authorization).toBe(`Bearer ${deviceToken}`)
  expect(stored('device')).toMatchObject({ token: deviceToken })
})

it('reopens Access when its token expired or the API asks for it', async () => {
  signedIn()
  secureStore.set(
    'promethee.access',
    JSON.stringify({ token, expiresAt: Date.now() - 1000 }),
  )
  mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': { body: { resume: null } },
    [`DELETE /auth/devices/${device.id}`]: { html: true },
  })
  await render(<App server={server} retry={false} />)
  expect(
    await screen.findByText(
      'Le contrôle d’accès de l’atelier a expiré. Reconnecte-toi pour continuer.',
    ),
  ).toBeOnTheScreen()
  // Access keeps an HttpOnly cookie: the shared cookie store carries it.
  await passAccess(null)
  expect(await screen.findByText('Bonjour Louve !')).toBeOnTheScreen()
  expect(stored('access')).toEqual({ token: null, expiresAt: null })

  await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
  expect(await screen.findByText('Hello Louve!')).toBeOnTheScreen()
  expect(secureStore.get('promethee.language')).toBe('en')
  // The Access login answers instead of the API: Access opens again.
  await fireEvent.press(screen.getByRole('button', { name: 'My account' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }))
  expect(
    await screen.findByRole('header', { name: 'Access check' }),
  ).toBeOnTheScreen()
  expect(
    screen.getByText(
      'The workshop access check has expired. Sign in again to continue.',
    ),
  ).toBeOnTheScreen()
  expect(stored('access')).toBeUndefined()
  expect(stored('device')).toMatchObject({ id: device.id })
})

it('reports a failed Access check and lets the person start again', async () => {
  let reachable = false
  mockApi({
    'GET /info': () => (reachable ? info : { html: true }),
  })
  await render(<App server={server} retry={false} />)
  await passAccess()
  expect(
    await screen.findByText('L’accès n’a pas pu être vérifié. Réessaie.'),
  ).toBeOnTheScreen()
  reachable = true
  await fireEvent.press(screen.getByRole('button', { name: 'Recommencer' }))
  await passAccess()
  expect(
    await screen.findByRole('header', { name: 'Connecter cet appareil' }),
  ).toBeOnTheScreen()
})

it('shows sign-in errors and clears the password', async () => {
  secureStore.set(
    'promethee.access',
    JSON.stringify({ token: null, expiresAt: null }),
  )
  mockApi({
    'GET /info': info,
    'POST /auth/devices': apiError('DEVICE_LIMIT', 409, { limit: 20 }),
  })
  await render(<App server={server} retry={false} />)
  const email = await screen.findByLabelText('E-mail ou identifiant')
  await fireEvent.changeText(email, 'louve@example.com')
  await fireEvent.changeText(screen.getByLabelText('Mot de passe'), 'other')
  await fireEvent.press(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /limite de 20 appareils/,
  )
  expect(screen.getByLabelText('Mot de passe').props.value).toBe('')
})

it('keeps the device signed in when the revocation fails', async () => {
  signedIn()
  mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': { body: { resume: null } },
    [`DELETE /auth/devices/${device.id}`]: apiError(
      'DATABASE_UNAVAILABLE',
      503,
    ),
  })
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Se déconnecter' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'La base est indisponible.',
  )
  expect(screen.getByRole('header', { name: 'Mon compte' })).toBeOnTheScreen()
  expect(stored('device')).toMatchObject({ id: device.id })
})

it('signs out from home while the profile cannot be read', async () => {
  signedIn()
  const calls = mockApi({
    'GET /info': info,
    'GET /me': apiError('INTERNAL_ERROR', 500),
    ...homeReads,
    ...accountReads,
    'GET /me/resume': { body: { resume: null } },
    [`DELETE /auth/devices/${device.id}`]: { status: 204 },
  })
  await render(<App server={server} retry={false} />)
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Mon compte' })).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Se déconnecter' }))
  expect(
    await screen.findByRole('header', { name: 'Connecter cet appareil' }),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'DELETE', `/auth/devices/${device.id}`)).toHaveLength(1)
  expect(stored('device')).toBeUndefined()
})

it('waits for an unreachable server and forgets a key revoked elsewhere', async () => {
  signedIn()
  let online = false
  mockApi({
    'GET /info': () => {
      if (!online) throw new TypeError('offline')
      return info
    },
    'GET /me': apiError('UNAUTHENTICATED', 401),
  })
  await render(<App server={server} retry={false} />)
  expect(
    await screen.findByText('Impossible de joindre l’API.'),
  ).toBeOnTheScreen()
  online = true
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('header', { name: 'Connecter cet appareil' }),
  ).toBeOnTheScreen()
  await waitFor(() => expect(stored('device')).toBeUndefined())
})

it('keeps the parameters of the errors of the Access check and of the start', async () => {
  const limit = apiError('MATERIAL_LIMIT', 409, { limit: 7 })
  mockApi({ 'GET /info': limit })
  const { unmount } = await render(<App server={server} retry={false} />)
  await passAccess()
  expect(await screen.findByRole('alert')).toHaveTextContent(/déjà 7 articles/)
  await unmount()
  signedIn()
  mockApi({ 'GET /info': limit })
  await render(<App server={server} retry={false} />)
  expect(await screen.findByRole('alert')).toHaveTextContent(/déjà 7 articles/)
})

it('refuses to start without a configured server address', async () => {
  const calls = mockApi({})
  await render(<App server={null} retry={false} />)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /compilée avec une adresse valide dans EXPO_PUBLIC_API_URL/,
  )
  expect(calls).toHaveLength(0)
})

it('gives the emergency page before Access and without the server', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  signedIn()
  const calls = mockApi({
    'GET /info': () => {
      throw new TypeError('offline')
    },
  })
  await render(<App server={server} retry={false} />)
  expect(
    await screen.findByText('Impossible de joindre l’API.'),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Urgences' }))
  expect(
    await screen.findByRole('header', { name: 'Urgences' }),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: /^Appeler le 15/ }))
  expect(open).toHaveBeenCalledWith('tel:15')
  const asked = calls.length
  await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
  expect(
    await screen.findByText('Impossible de joindre l’API.'),
  ).toBeOnTheScreen()
  // The page asked nothing of the server.
  expect(calls).toHaveLength(asked)
  open.mockRestore()
})

it('gives the emergency page from the Access check', async () => {
  mockApi({ 'GET /info': info })
  await render(<App server={server} retry={false} />)
  expect(
    await screen.findByRole('header', { name: 'Contrôle d’accès' }),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Urgences' }))
  expect(await screen.findByText('Tout de suite')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
  expect(await screen.findByTestId('access-webview')).toBeOnTheScreen()
})
