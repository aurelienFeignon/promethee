import { gcm } from '@noble/ciphers/aes.js'
import { hexToBytes, managedNonce } from '@noble/ciphers/utils.js'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { QueryClient } from '@tanstack/react-query'
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client'
import type { PersistedClient } from '@tanstack/react-query-persist-client'
import { App } from './App'
import {
  cacheBuster,
  cacheMaxAge,
  createOfflineCache,
  deserializeClient,
  serializeClient,
} from './offline'
import {
  accountReads,
  apiError,
  device,
  deviceToken,
  homeReads,
  info,
  mockApi,
  profile,
  resume,
  secureStore,
  server,
  storeSession,
} from './test/api'
import type { Reply } from './test/api'
import { pullToRefresh } from './test/screen'
import { multiScreen } from './test/workshop'

/** The files of the mocked expo-file-system, by URI. */
const files = (
  jest.requireMock('expo-file-system') as { __files: Map<string, Uint8Array> }
).__files

const offlineNotice = /^Pas de réseau/
const day = 24 * 60 * 60_000

/** Bytes as text, one character a byte, and back. */
const latin1 = (bytes: Uint8Array) => String.fromCharCode(...bytes)
const bytesOf = (text: string) =>
  Uint8Array.from(text, (char) => char.charCodeAt(0))

const storedKey = () => {
  const value = secureStore.get('promethee.cache')
  return value === undefined
    ? undefined
    : (JSON.parse(value) as { key: string; owner: string })
}

/** The cache written on the phone, opened with the key of the store. */
function readCache() {
  const sealed = [...files.values()][0]
  const record = storedKey()
  if (!sealed || !record) return undefined
  const text = managedNonce(gcm)(
    hexToBytes(record.key),
    bytesOf(record.owner),
  ).decrypt(sealed)
  return deserializeClient(latin1(text))
}

const cachedKeys = () =>
  readCache()?.clientState.queries.map(({ queryKey }) => queryKey[0])

/** Waits until the phone holds the resume card of Louve. */
const resumeKept = () =>
  waitFor(() => expect(cachedKeys()).toContain('learning-resume'))

/** No write runs any more: the throttle of the writes has passed. */
const writesSettle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 1100)))

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

/** Home and « Mon compte », every request failing while offline. */
function homeServer(overrides: Record<string, Reply> = {}) {
  const network = { online: true }
  const routes: Record<string, Reply> = {
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': resume,
    ...overrides,
  }
  const calls = mockApi(
    Object.fromEntries(
      Object.entries(routes).map(([route, reply]) => [
        route,
        () => {
          if (!network.online) throw new TypeError('Network request failed')
          return reply
        },
      ]),
    ),
  )
  return { calls, network }
}

describe('offline start', () => {
  it(
    'shows the reads kept on the phone with the notice, sealed on disk',
    async () => {
      const { network } = homeServer()
      const { unmount } = await render(<App server={server} retry={false} />)
      expect(await screen.findByText('Tracer un rectangle')).toBeOnTheScreen()
      await resumeKept()

      // Sealed with a key of 32 bytes held by the secure store for Louve.
      expect(storedKey()).toEqual({
        key: expect.stringMatching(/^[0-9a-f]{64}$/),
        owner: profile.id,
      })
      const sealed = latin1([...files.values()][0]!)
      for (const clear of ['Tracer un rectangle', 'louve', 'Louve', profile.id])
        expect(sealed).not.toContain(clear)
      await unmount()

      network.online = false
      await render(<App server={server} retry={false} />)
      expect(await screen.findByText('Tracer un rectangle')).toBeOnTheScreen()
      expect(
        screen.getByRole('header', { name: 'Bonjour Louve !' }),
      ).toBeOnTheScreen()
      expect(await screen.findByText(offlineNotice)).toBeOnTheScreen()
    },
    multiScreen,
  )

  it('waits for the network when nothing was kept', async () => {
    homeServer().network.online = false
    await render(<App server={server} retry={false} />)
    expect(
      await screen.findByText('Impossible de joindre l’API.'),
    ).toBeOnTheScreen()
    expect(files.size).toBe(0)
  })

  it(
    'never writes the photo nor the devices',
    async () => {
      homeServer({
        'GET /me/photo': { body: { image: 'aGVsbG8=' } },
        'GET /auth/devices': { body: [device] },
      })
      await render(<App server={server} retry={false} />)
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Mon compte' }),
      )
      expect(await screen.findByText(device.name)).toBeOnTheScreen()
      await resumeKept()
      await writesSettle()
      expect(cachedKeys()).toEqual(
        expect.not.arrayContaining(['profile-photo', 'devices']),
      )
      expect(cachedKeys()).toContain('profile')
    },
    multiScreen,
  )
})

describe('erasure', () => {
  it(
    'erases the cache and its key at sign-out, then keeps the next account',
    async () => {
      const other = {
        ...profile,
        id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f002',
        username: 'renard',
        displayName: 'Renard',
      }
      homeServer({
        [`DELETE /auth/devices/${device.id}`]: { status: 204 },
        'POST /auth/devices': {
          status: 201,
          body: { device, token: deviceToken, profile: other },
        },
      })
      await render(<App server={server} retry={false} />)
      await resumeKept()
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Mon compte' }),
      )
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Se déconnecter' }),
      )
      expect(
        await screen.findByRole('header', { name: 'Connecter cet appareil' }),
      ).toBeOnTheScreen()
      expect(files.size).toBe(0)
      expect(storedKey()).toBeUndefined()

      await fireEvent.changeText(
        screen.getByLabelText('Adresse e-mail'),
        'renard@example.com',
      )
      await fireEvent.changeText(screen.getByLabelText('Mot de passe'), 'x')
      await fireEvent.changeText(
        screen.getByLabelText('Nom de cet appareil'),
        'Pixel',
      )
      await fireEvent.press(
        screen.getByRole('button', { name: 'Se connecter' }),
      )
      expect(await screen.findByText('Bonjour Renard !')).toBeOnTheScreen()
      await resumeKept()
      expect(storedKey()?.owner).toBe(other.id)
      expect(readCache()?.clientState.queries).toContainEqual(
        expect.objectContaining({
          queryKey: ['profile'],
          state: expect.objectContaining({ data: other }),
        }),
      )
    },
    multiScreen,
  )

  it(
    'erases the cache when the sign-out cannot reach the server',
    async () => {
      const { network } = homeServer({
        [`DELETE /auth/devices/${device.id}`]: { status: 204 },
      })
      await render(<App server={server} retry={false} />)
      await resumeKept()
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Mon compte' }),
      )
      network.online = false
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Se déconnecter' }),
      )
      expect(
        await screen.findByText('Impossible de joindre l’API.'),
      ).toBeOnTheScreen()
      expect(files.size).toBe(0)
      expect(storedKey()).toBeUndefined()

      // Still signed in, the next reads stay in memory only.
      network.online = true
      await pullToRefresh()
      await writesSettle()
      expect(files.size).toBe(0)
      expect(secureStore.get('promethee.device')).toBeDefined()
    },
    multiScreen,
  )

  it(
    'erases the cache and its key on the first 401 of the device key',
    async () => {
      let revoked = false
      mockApi({
        'GET /info': info,
        'GET /me': { body: profile },
        ...homeReads,
        'GET /me/resume': () =>
          revoked ? apiError('UNAUTHENTICATED', 401) : resume,
      })
      await render(<App server={server} retry={false} />)
      await resumeKept()
      revoked = true
      await pullToRefresh()
      expect(
        await screen.findByRole('header', { name: 'Connecter cet appareil' }),
      ).toBeOnTheScreen()
      await writesSettle()
      expect(files.size).toBe(0)
      expect(storedKey()).toBeUndefined()
      expect(secureStore.get('promethee.device')).toBeUndefined()
    },
    multiScreen,
  )
})

describe('offline cache', () => {
  // Without the throttle of the app: each save writes at once.
  const newCache = () => createOfflineCache({ throttleTime: 0 })
  // Their timers of garbage collection would keep Jest running.
  const clients: QueryClient[] = []
  const newClient = () => {
    const queries = new QueryClient()
    clients.push(queries)
    return queries
  }
  afterEach(() => clients.splice(0).forEach((queries) => queries.clear()))

  /** A client holding the catalog read `age` ago, and some excluded reads. */
  function client(age = 0) {
    const queries = newClient()
    const updatedAt = Date.now() - age
    queries.setQueryData(['catalog', 'fr'], [{ slug: 'freecad' }], {
      updatedAt,
    })
    queries.setQueryData(['profile-photo', profile.id], { image: 'aGVsbG8=' })
    queries.setQueryData(['devices', profile.id], [device])
    queries.setQueryData(['artifacts', profile.id, 1], { entries: [] })
    queries.setQueryData(['practical-candidates', profile.id], [])
    queries.setQueryData(['inventory-picker', profile.id, ''], { entries: [] })
    return queries
  }

  async function save(
    cache: ReturnType<typeof createOfflineCache>,
    queries: QueryClient,
    buster = cacheBuster,
  ) {
    await cache.claim(profile.id, queries)
    await persistQueryClientSave({
      queryClient: queries,
      ...cache.options,
      buster,
    })
  }

  async function restore(cache = newCache()) {
    const queries = newClient()
    await persistQueryClientRestore({ queryClient: queries, ...cache.options })
    return queries.getQueryData(['catalog', 'fr'])
  }

  it('keeps the listed reads only, and restores them', async () => {
    const cache = newCache()
    await save(cache, client())
    expect(cachedKeys()).toEqual(['catalog'])
    const fresh = newCache()
    expect(await restore(fresh)).toEqual([{ slug: 'freecad' }])
    expect(await fresh.hasRestored()).toBe(true)
  })

  it('drops reads older than seven days, and a cache saved as long ago', async () => {
    await save(newCache(), client(cacheMaxAge + 1))
    expect(readCache()?.clientState.queries).toEqual([])

    await save(newCache(), client())
    const now = Date.now()
    const later = jest.spyOn(Date, 'now').mockReturnValue(now + 8 * day)
    expect(await restore()).toBeUndefined()
    later.mockRestore()
    expect(files.size).toBe(0)
  })

  it('drops the cache of another build or format', async () => {
    await save(newCache(), client(), 'older')
    expect(await restore()).toBeUndefined()
    expect(files.size).toBe(0)
  })

  it('drops the cache when nobody is signed in or it was tampered with', async () => {
    await save(newCache(), client())
    secureStore.delete('promethee.device')
    expect(await restore()).toBeUndefined()
    expect(files.size).toBe(0)
    expect(storedKey()).toBeUndefined()

    storeSession()
    await save(newCache(), client())
    const [uri, sealed] = [...files.entries()][0]!
    sealed[sealed.length - 1]! ^= 1
    files.set(uri, sealed)
    const cache = newCache()
    expect(await restore(cache)).toBeUndefined()
    expect(await cache.hasRestored()).toBe(false)
    expect(files.size).toBe(0)
  })

  it('erases the reads of another account', async () => {
    const cache = newCache()
    await save(cache, client())
    const queries = newClient()
    await persistQueryClientRestore({ queryClient: queries, ...cache.options })
    queries.setQueryData(['profile'], profile)

    await cache.claim('another-account', queries)
    expect(files.size).toBe(0)
    expect(queries.getQueryData(['catalog', 'fr'])).toBeUndefined()
    expect(queries.getQueryData(['profile'])).toEqual(profile)
    // A key left by another account is replaced, never reused.
    await save(newCache(), client())
    await newCache().claim('another-account', newClient())
    expect(files.size).toBe(0)
  })

  it('writes nothing without an owner, nor once wiped or stopped', async () => {
    const cache = newCache()
    const queries = client()
    await persistQueryClientSave({ queryClient: queries, ...cache.options })
    expect(files.size).toBe(0)

    await save(cache, queries)
    cache.stop()
    files.clear()
    await persistQueryClientSave({ queryClient: queries, ...cache.options })
    expect(files.size).toBe(0)
  })

  it('stores a failed reload as the data it kept', () => {
    const text = serializeClient({
      timestamp: 1,
      buster: cacheBuster,
      clientState: {
        mutations: [],
        queries: [
          {
            queryKey: ['course', 'freecad', 'fr'],
            queryHash: 'x',
            dehydratedAt: 1,
            state: {
              data: { title: 'Électronique — ½' },
              dataUpdateCount: 1,
              dataUpdatedAt: Date.now(),
              error: new Error('offline'),
              errorUpdateCount: 1,
              errorUpdatedAt: 1,
              fetchFailureCount: 1,
              fetchFailureReason: new Error('offline'),
              fetchMeta: null,
              isInvalidated: false,
              status: 'error',
              fetchStatus: 'idle',
            },
          },
        ],
      },
    } as PersistedClient)
    // One byte a character: no TextDecoder needed to read it back.
    expect(text).toMatch(/^[ -~]*$/)
    const [query] = deserializeClient(text).clientState.queries
    expect(query!.state).toMatchObject({
      data: { title: 'Électronique — ½' },
      status: 'success',
      error: null,
    })
  })
})
