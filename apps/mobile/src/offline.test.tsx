import { gcm } from '@noble/ciphers/aes.js'
import { hexToBytes, managedNonce } from '@noble/ciphers/utils.js'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { renderHook } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client'
import type { PersistedClient } from '@tanstack/react-query-persist-client'
import { App } from './App'
import { useDevices, useProfilePhoto } from './account/queries'
import type { MobileClient } from './api'
import { cacheMaxAge, kept } from './cache'
import { useLearningProgress } from './learning/queries'
import { useArtifacts, useMyArtifacts } from './library/queries'
import { useItemChoices } from './materials/queries'
import {
  cacheBuster,
  createOfflineCache,
  deserializeClient,
  serializeClient,
} from './offline'
import { usePracticalCandidates } from './progress/queries'
import { useProjects } from './projects/queries'
import {
  accountReads,
  apiError,
  device,
  deviceToken,
  homeReads,
  info,
  mockApi,
  offlineServer,
  parentProfile,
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

/** Bytes as text, one character a byte, and back. */
const latin1 = (bytes: Uint8Array) => String.fromCharCode(...bytes)
const bytesOf = (text: string) =>
  Uint8Array.from(text, (char) => char.charCodeAt(0))

const storedKey = () => {
  const value = secureStore.get('promethee.cache')
  return value === undefined
    ? undefined
    : (JSON.parse(value) as { key: string; owner: string; device: string })
}

const cipher = (record: { key: string; owner: string }) =>
  managedNonce(gcm)(hexToBytes(record.key), bytesOf(record.owner))

const cacheUri = 'file:///data/documents/promethee-cache.bin'

/** The cache written on the phone, opened with the key of the store. */
function readCache() {
  const sealed = files.get(cacheUri)
  const record = storedKey()
  if (!sealed || !record) return undefined
  return JSON.parse(latin1(cipher(record).decrypt(sealed))) as PersistedClient
}

/** A query of the cache, its data read `age` ago. */
function dehydrated(queryKey: unknown[], data: unknown, age = 0) {
  return {
    queryKey,
    queryHash: JSON.stringify(queryKey),
    dehydratedAt: Date.now(),
    meta: { persist: true },
    state: {
      data,
      dataUpdateCount: 1,
      dataUpdatedAt: Date.now() - age,
      error: null,
      errorUpdateCount: 0,
      errorUpdatedAt: 0,
      fetchFailureCount: 0,
      fetchFailureReason: null,
      fetchMeta: null,
      isInvalidated: false,
      status: 'success',
      fetchStatus: 'idle',
    },
  }
}

/** Seals a cache for Louve on this device, as the app would. */
function plant(
  queries: ReturnType<typeof dehydrated>[],
  { timestamp = Date.now(), buster = cacheBuster } = {},
) {
  const record = { key: 'ab'.repeat(32), owner: profile.id, device: device.id }
  secureStore.set('promethee.cache', JSON.stringify(record))
  const client = { timestamp, buster, clientState: { mutations: [], queries } }
  files.set(
    cacheUri,
    cipher(record).encrypt(
      bytesOf(serializeClient(client as unknown as PersistedClient)),
    ),
  )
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
const homeServer = (overrides: Record<string, Reply> = {}) =>
  offlineServer({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': resume,
    ...overrides,
  })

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
        device: device.id,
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

  it.each([
    ['nothing was kept', () => undefined],
    [
      'every read is too old',
      () => plant([dehydrated(['profile'], profile, cacheMaxAge + 1)]),
    ],
    [
      'the cache is too old',
      () =>
        plant([dehydrated(['profile'], profile)], {
          timestamp: Date.now() - cacheMaxAge - 1,
        }),
    ],
  ])('waits for the network when %s', async (_case, setUp) => {
    setUp()
    homeServer().network.online = false
    await render(<App server={server} retry={false} />)
    expect(
      await screen.findByText('Impossible de joindre l’API.'),
    ).toBeOnTheScreen()
    expect(screen.queryByText('Bonjour Louve !')).toBeNull()
  })

  it(
    'never writes the photo nor the devices',
    async () => {
      // An adult: a child's devices are not listed on its phone.
      homeServer({
        'GET /me': { body: parentProfile },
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
        screen.getByLabelText('E-mail ou identifiant'),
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
    queries.setQueryDefaults(['catalog'], kept)
    queries.setQueryDefaults(['profile'], kept)
    clients.push(queries)
    return queries
  }
  afterEach(() => clients.splice(0).forEach((queries) => queries.clear()))

  /** A client holding the profile and the catalog, and a read not kept. */
  function client(age = 0) {
    const queries = newClient()
    const updatedAt = Date.now() - age
    queries.setQueryData(['profile'], profile, { updatedAt })
    queries.setQueryData(['catalog', 'fr'], [{ slug: 'freecad' }], {
      updatedAt,
    })
    queries.setQueryData(['devices', profile.id], [device])
    return queries
  }

  async function save(
    cache: ReturnType<typeof createOfflineCache>,
    queries: QueryClient,
  ) {
    await cache.claim(profile.id, queries)
    await persistQueryClientSave({ queryClient: queries, ...cache.options })
  }

  /** Restores as `PersistQueryClientProvider` does, then tells the cache. */
  async function restore(cache = newCache()) {
    const queries = newClient()
    await persistQueryClientRestore({ queryClient: queries, ...cache.options })
    cache.restored(queries)
    return { queries, found: await cache.hasRestored() }
  }

  it('keeps the reads marked kept only, and restores them', async () => {
    await save(newCache(), client())
    expect(cachedKeys()).toEqual(['profile', 'catalog'])
    const { queries, found } = await restore()
    expect(found).toBe(true)
    expect(queries.getQueryData(['catalog', 'fr'])).toEqual([
      { slug: 'freecad' },
    ])
  })

  it('never marks the photo, the devices, the library, the selector nor the reviews', async () => {
    const queries = newClient()
    const pending = () => () => new Promise(() => undefined)
    const learner = {
      client: new Proxy({}, { get: pending }) as MobileClient,
      userId: profile.id,
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queries}>{children}</QueryClientProvider>
    )
    await renderHook(
      () => {
        useProfilePhoto(learner)
        useDevices(learner)
        useArtifacts(learner, 1)
        useMyArtifacts(learner)
        useItemChoices(learner, '', true)
        usePracticalCandidates(learner)
        useLearningProgress(learner)
        useProjects(learner, 1)
      },
      { wrapper },
    )
    const persisted = Object.fromEntries(
      queries
        .getQueryCache()
        .getAll()
        .map(({ queryKey, meta }) => [queryKey[0], meta?.persist === true]),
    )
    expect(persisted).toEqual({
      'profile-photo': false,
      devices: false,
      artifacts: false,
      'inventory-picker': false,
      'practical-candidates': false,
      'learning-progress': true,
      projects: true,
    })
  })

  it('drops at restore the reads older than seven days', async () => {
    plant([
      dehydrated(['profile'], profile),
      dehydrated(['catalog', 'fr'], [], cacheMaxAge + 1),
    ])
    const { queries, found } = await restore()
    expect(found).toBe(true)
    expect(queries.getQueryData(['catalog', 'fr'])).toBeUndefined()
    expect(queries.getQueryData(['profile'])).toEqual(profile)
  })

  it('writes no read older than seven days', async () => {
    await save(newCache(), client(cacheMaxAge + 1))
    expect(readCache()?.clientState.queries).toEqual([])
  })

  it.each([
    ['saved over seven days ago', { timestamp: Date.now() - cacheMaxAge - 1 }],
    ['of another build or format', { buster: 'older' }],
  ])('drops a cache %s', async (_case, options) => {
    plant([dehydrated(['profile'], profile)], options)
    const { queries, found } = await restore()
    expect(found).toBe(false)
    expect(queries.getQueryData(['profile'])).toBeUndefined()
    expect(files.size).toBe(0)
    expect(storedKey()).toBeUndefined()
  })

  it('restores nothing without a profile', async () => {
    plant([dehydrated(['catalog', 'fr'], [])])
    expect((await restore()).found).toBe(false)
  })

  it('drops the cache of another device key, nobody signed in or tampered', async () => {
    plant([dehydrated(['profile'], profile)])
    secureStore.set(
      'promethee.device',
      JSON.stringify({ id: 'another-key', token: deviceToken, issuedAt: 1 }),
    )
    expect((await restore()).found).toBe(false)
    expect(files.size).toBe(0)
    expect(storedKey()).toBeUndefined()

    plant([dehydrated(['profile'], profile)])
    secureStore.delete('promethee.device')
    expect((await restore()).found).toBe(false)
    expect(files.size).toBe(0)

    storeSession()
    plant([dehydrated(['profile'], profile)])
    files.get(cacheUri)![0]! ^= 1
    expect((await restore()).found).toBe(false)
    expect(files.size).toBe(0)
  })

  it('writes through a draft, and drops a draft left by a crash', async () => {
    const draft = `${cacheUri}.tmp`
    files.set(draft, new Uint8Array([1, 2, 3]))
    plant([dehydrated(['profile'], profile)])
    expect((await restore()).found).toBe(true)
    expect(files.has(draft)).toBe(false)

    files.clear()
    const cache = newCache()
    const queries = client()
    await save(cache, queries)
    expect([...files.keys()]).toEqual([cacheUri])
    // Leaving the screen writes at once, past the throttle.
    queries.setQueryData(['catalog', 'fr'], [{ slug: 'arduino' }])
    await cache.flush(queries)
    expect(readCache()?.clientState.queries[1]?.state.data).toEqual([
      { slug: 'arduino' },
    ])
  })

  it('erases the reads of another account, in memory and on the phone', async () => {
    plant([dehydrated(['profile'], profile), dehydrated(['catalog', 'fr'], [])])
    const cache = newCache()
    const { queries } = await restore(cache)
    await cache.claim('another-account', queries)
    expect(files.size).toBe(0)
    expect(storedKey()).toBeUndefined()
    expect(queries.getQueryData(['catalog', 'fr'])).toBeUndefined()
    expect(queries.getQueryData(['profile'])).toEqual(profile)
  })

  it('drops a write asked before a wipe and a claim by another account', async () => {
    const cache = newCache()
    const queries = client()
    await cache.claim(profile.id, queries)
    const saving = persistQueryClientSave({
      queryClient: queries,
      ...cache.options,
    })
    const erased = cache.wipe()
    await cache.claim('another-account', newClient())
    await Promise.all([saving, erased])
    expect(files.size).toBe(0)
    expect(storedKey()).toBeUndefined()

    // The next write is the new account's, under a new key.
    await persistQueryClientSave({ queryClient: newClient(), ...cache.options })
    expect(storedKey()?.owner).toBe('another-account')
    expect(readCache()?.clientState.queries).toEqual([])
  })

  it('writes nothing without an owner, nor once stopped', async () => {
    const cache = newCache()
    const queries = client()
    await persistQueryClientSave({ queryClient: queries, ...cache.options })
    await cache.flush(queries)
    expect(files.size).toBe(0)

    await save(cache, queries)
    cache.stop()
    files.clear()
    await persistQueryClientSave({ queryClient: queries, ...cache.options })
    expect(files.size).toBe(0)
  })

  it('stores a failed reload as the data it kept', () => {
    const query = dehydrated(['course', 'freecad', 'fr'], {
      title: 'Électronique — ½',
    })
    const text = serializeClient({
      timestamp: 1,
      buster: cacheBuster,
      clientState: {
        mutations: [],
        queries: [
          {
            ...query,
            state: {
              ...query.state,
              error: new Error('offline'),
              fetchFailureCount: 1,
              status: 'error',
            },
          },
        ],
      },
    } as unknown as PersistedClient)
    // One byte a character: no TextDecoder needed to read it back.
    expect(text).toMatch(/^[ -~]*$/)
    const [restored] = deserializeClient(text).clientState.queries
    expect(restored!.state).toMatchObject({
      data: { title: 'Électronique — ½' },
      status: 'success',
      error: null,
    })
  })
})
