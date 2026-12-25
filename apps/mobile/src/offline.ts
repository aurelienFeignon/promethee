import { gcm } from '@noble/ciphers/aes.js'
import { bytesToHex, hexToBytes, managedNonce } from '@noble/ciphers/utils.js'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import type { Query, QueryClient, QueryKey } from '@tanstack/react-query'
import type {
  PersistedClient,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client'
import { getRandomBytes } from 'expo-crypto'
import { File, Paths } from 'expo-file-system'
import app from '../app.json'
import { hasDevice, loadCacheKey, saveCacheKey } from './storage'
import type { CacheKey } from './storage'
import { profileKey } from './session/useSession'

/**
 * Reads of the app kept on the phone for a start without network (ADR
 * 0005). The dehydrated cache is sealed with AES-256-GCM under a random
 * key held in the secure store with the account it belongs to, and
 * written to one file of the app. Nothing is written without an owner;
 * a sign-out, a revoked key, another account or another format erases
 * the file and the key.
 */

/** Version of the format of the file: raise it when it changes. */
export const cacheSchemaVersion = 1

/** Longest life of a read on the phone, renewed by each new read. */
export const cacheMaxAge = 7 * 24 * 60 * 60_000

/** Discards the cache of another build or another format. */
export const cacheBuster = `${app.expo.version}+${app.expo.android.versionCode}/${cacheSchemaVersion}`

/**
 * First element of the keys of the reads kept: courses and lessons,
 * progress, projects and their board, inventory and materials, badges and
 * skills, history, and the profile. The photo, the library, the devices,
 * the reviews of other learners and the item selector stay in memory.
 */
export const persistedKeys = [
  'profile',
  'catalog',
  'course',
  'lesson',
  'lesson-bookmark',
  'lesson-completion',
  'lesson-realization',
  'exercise',
  'learning-progress',
  'learning-resume',
  'learning-rewards',
  'learning-history',
  'skills',
  'projects',
  'project',
  'project-board',
  'project-materials',
  'inventory',
  'inventory-item',
] as const

const persisted = new Set<unknown>(persistedKeys)

export const isPersistedKey = (queryKey: QueryKey) => persisted.has(queryKey[0])

const fresh = (dataUpdatedAt: number) =>
  Date.now() - dataUpdatedAt <= cacheMaxAge

/**
 * A read worth keeping: listed, with data younger than `cacheMaxAge`. A
 * failed reload keeps the data it had.
 */
export function shouldPersistQuery(query: Query) {
  return (
    isPersistedKey(query.queryKey) &&
    query.state.data !== undefined &&
    fresh(query.state.dataUpdatedAt)
  )
}

/**
 * JSON of the client with every query stored as a success: a reload
 * that failed offline would otherwise come back as an error. Every
 * character past ASCII is escaped, so the text is one byte a character
 * and needs no TextDecoder, which Hermes may lack.
 */
export function serializeClient(client: PersistedClient) {
  const queries = client.clientState.queries.map((query) => ({
    ...query,
    state: {
      ...query.state,
      status: 'success' as const,
      error: null,
      fetchFailureCount: 0,
      fetchFailureReason: null,
      fetchStatus: 'idle' as const,
    },
  }))
  return JSON.stringify({
    ...client,
    clientState: { mutations: [], queries },
  }).replace(
    /[\u007f-\uffff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
}

/** The client read back, without the reads now too old or not listed. */
export function deserializeClient(text: string): PersistedClient {
  const client = JSON.parse(text) as PersistedClient
  return {
    ...client,
    clientState: {
      mutations: [],
      queries: client.clientState.queries.filter(
        (query) =>
          isPersistedKey(query.queryKey) && fresh(query.state.dataUpdatedAt),
      ),
    },
  }
}

const toBytes = (ascii: string) =>
  Uint8Array.from(ascii, (char) => char.charCodeAt(0))

function fromBytes(bytes: Uint8Array) {
  let text = ''
  // By slices: one call with every byte would overflow the stack.
  for (let start = 0; start < bytes.length; start += 0x2000)
    text += String.fromCharCode(...bytes.subarray(start, start + 0x2000))
  return text
}

/** AES-256-GCM with a random nonce before each text, bound to the owner. */
const seal = ({ key, owner }: CacheKey) =>
  managedNonce(gcm, (length = gcm.nonceLength) => getRandomBytes(length))(
    hexToBytes(key),
    toBytes(owner),
  )

export interface OfflineCacheOptions {
  /** File of the sealed cache, in the app's documents by default. */
  file?: File
  /** Least time between two writes, in milliseconds. */
  throttleTime?: number
}

export function createOfflineCache({
  file = new File(Paths.document, 'promethee-cache.bin'),
  throttleTime = 1000,
}: OfflineCacheOptions = {}) {
  /** Account whose reads may be written; null stops the writes. */
  let owner: string | null = null
  /** Raised by each erasure: a write asked before it is dropped. */
  let generation = 0
  let restored = false
  let settle: () => void = () => undefined
  const firstRestore = new Promise<void>((resolve) => (settle = resolve))
  let queue: Promise<unknown> = Promise.resolve()
  /** One file operation at a time, in the order asked. */
  const run = <T>(task: () => Promise<T>) => {
    const next = queue.then(task)
    queue = next.catch(() => undefined)
    return next
  }
  /** The file first: once it is gone, the key opens nothing. */
  const erase = async () => {
    try {
      if (file.exists) file.delete()
    } finally {
      await saveCacheKey(null)
    }
  }

  /** The sealed text, if it belongs to the account signed in. */
  const restore = async () => {
    if (!file.exists) return null
    const [record, session] = await Promise.all([loadCacheKey(), hasDevice()])
    try {
      if (!record || !session) throw new Error('No owner')
      const text = fromBytes(seal(record).decrypt(await file.bytes()))
      owner = record.owner
      restored = true
      return text
    } catch {
      // Tampered, of another key, or with nobody signed in.
      await erase()
      return null
    }
  }

  const storage = {
    getItem: () =>
      run(async () => {
        try {
          return await restore()
        } finally {
          settle()
        }
      }),
    setItem: (_key: string, text: string) => {
      const asked = generation
      return run(async () => {
        const current = owner
        if (!current || asked !== generation) return
        let record = await loadCacheKey()
        if (record?.owner !== current) {
          record = { key: bytesToHex(getRandomBytes(32)), owner: current }
          await saveCacheKey(record)
        }
        await file.write(seal(record).encrypt(toBytes(text)))
      })
    },
    removeItem: () => run(erase),
  }

  const persister = createAsyncStoragePersister({
    storage,
    key: 'promethee.queries',
    throttleTime,
    serialize: serializeClient,
    deserialize: deserializeClient,
  })

  /** Stops the writes now and erases the file and its key. */
  const wipe = () => {
    owner = null
    generation += 1
    restored = false
    return run(erase)
  }

  return {
    /** Options of `PersistQueryClientProvider`. */
    options: {
      persister,
      maxAge: cacheMaxAge,
      buster: cacheBuster,
      dehydrateOptions: {
        shouldDehydrateQuery: shouldPersistQuery,
        // No queue of offline writes: a write needs the network.
        shouldDehydrateMutation: () => false,
      },
    } satisfies Omit<PersistQueryClientOptions, 'queryClient'>,
    /** Whether the start found reads of the account, once it looked. */
    hasRestored: async () => {
      await firstRestore
      return restored
    },
    wipe,
    /**
     * Lets the reads of `userId` be written. The reads of another account,
     * on the phone or in `queries`, are erased first.
     */
    claim: (userId: string, queries: QueryClient) => {
      if (owner === userId) return Promise.resolve()
      if (owner !== null) {
        queries.removeQueries({
          predicate: ({ queryKey }) => queryKey[0] !== profileKey[0],
        })
        wipe().catch(() => undefined)
      }
      owner = userId
      return run(async () => {
        const record = await loadCacheKey()
        if (record && record.owner !== userId) await erase()
      })
    },
    /** Stops the writes, keeping the file: the app closes. */
    stop: () => {
      owner = null
      generation += 1
    },
    /** Keeps the listed reads in memory as long as on the phone. */
    configure: (queries: QueryClient) => {
      for (const key of persistedKeys)
        queries.setQueryDefaults([key], { gcTime: cacheMaxAge })
    },
  }
}

export type OfflineCache = ReturnType<typeof createOfflineCache>
