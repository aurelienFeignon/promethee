import { gcm } from '@noble/ciphers/aes.js'
import { bytesToHex, hexToBytes, managedNonce } from '@noble/ciphers/utils.js'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { dehydrate } from '@tanstack/react-query'
import type { Query, QueryClient } from '@tanstack/react-query'
import type {
  PersistedClient,
  Persister,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client'
import type { Profile } from '@promethee/api-client'
import { getRandomBytes } from 'expo-crypto'
import { File, Paths } from 'expo-file-system'
import app from '../app.json'
import { cacheMaxAge } from './cache'
import { profileKey } from './session/useSession'
import { loadCacheKey, loadDeviceId, saveCacheKey } from './storage'
import type { CacheKey } from './storage'

/**
 * Reads of the app kept on the phone for a start without network (ADR
 * 0005). The dehydrated cache is sealed with AES-256-GCM under a random
 * key held in the secure store with the account and the device key it
 * belongs to, and written to one file of the app. Nothing is written
 * without an owner; a sign-out, a revoked key, another account or another
 * build erases the file and the key. The reads kept are those whose
 * options spread `kept` (`cache.ts`).
 */

/**
 * Version of the format of the file: raise it when it changes. 3: the
 * profile is kept without the child's assistant. 4: each step of a lesson
 * carries its figure, or null.
 */
export const cacheSchemaVersion = 4

/**
 * Discards the cache of another build: the CI sets EXPO_PUBLIC_BUILD_ID to
 * the commit of the APK, `dev` on a computer.
 */
export const cacheBuster = [
  `${app.expo.version}+${app.expo.android.versionCode}`,
  process.env.EXPO_PUBLIC_BUILD_ID || 'dev',
  cacheSchemaVersion,
].join('/')

const fresh = (dataUpdatedAt: number) =>
  Date.now() - dataUpdatedAt <= cacheMaxAge

/**
 * A read worth keeping: marked by `kept`, with data younger than
 * `cacheMaxAge`. A failed reload keeps the data it had.
 */
export function shouldPersistQuery(query: Query) {
  return (
    query.meta?.persist === true &&
    query.state.data !== undefined &&
    fresh(query.state.dataUpdatedAt)
  )
}

/**
 * The profile as written on the phone: without the child's assistant (its
 * mode and its agreement) nor the codes `ai.*`, which tell that it was
 * granted and agreed to (ADR 0006, T5). Nothing of the child's assistant
 * is kept: the assistant reads the profile again before it opens.
 */
export function keptProfileData(profile: Profile): Profile {
  const { assistant, ...kept } = profile
  return {
    ...kept,
    privileges: kept.privileges.filter((code) => !code.startsWith('ai.')),
  }
}

/**
 * JSON of the client with every query stored as a success: a reload that
 * failed offline would otherwise come back as an error. Every character
 * past ASCII is escaped, so the text is one byte a character: Hermes has a
 * TextEncoder but no TextDecoder.
 */
export function serializeClient(client: PersistedClient) {
  const queries = client.clientState.queries.map((query) => ({
    ...query,
    state: {
      ...query.state,
      data:
        query.queryKey[0] === profileKey[0]
          ? keptProfileData(query.state.data as Profile)
          : query.state.data,
      status: 'success' as const,
      error: null,
      fetchFailureCount: 0,
      fetchFailureReason: null,
    },
  }))
  return JSON.stringify({
    ...client,
    clientState: { ...client.clientState, queries },
  }).replace(
    /[\u007f-\uffff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
}

/** The client read back, without the reads now older than `cacheMaxAge`. */
export function deserializeClient(text: string): PersistedClient {
  const client = JSON.parse(text) as PersistedClient
  return {
    ...client,
    clientState: {
      ...client.clientState,
      queries: client.clientState.queries.filter(({ state }) =>
        fresh(state.dataUpdatedAt),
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

const storageKey = 'promethee.queries'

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
  /** Written first, then moved over the file: a crash leaves either. */
  const draft = () => new File(`${file.uri}.tmp`)
  /** Account whose reads may be written; null stops the writes. */
  let owner: string | null = null
  /** Raised when the owner changes: a write asked before is dropped. */
  let generation = 0
  /** Key of the cache once read; undefined until then. */
  let record: CacheKey | null | undefined
  let settleRestore: (found: boolean) => void = () => undefined
  /** Whether the start restored a profile, once the restore is over. */
  let firstRestore = new Promise<boolean>(
    (resolve) => (settleRestore = resolve),
  )
  /** Generation of each text serialized, until it is written. */
  const asked = new Map<string, number>()
  let queue: Promise<unknown> = Promise.resolve()
  /** One file operation at a time, in the order asked. */
  const run = <T>(task: () => Promise<T>) => {
    const next = queue.then(task)
    queue = next.catch(() => undefined)
    return next
  }

  const removeFile = (target: File) => {
    if (target.exists) target.delete()
  }
  /** The files first: once they are gone, the key opens nothing. */
  const erase = async () => {
    record = null
    try {
      removeFile(draft())
      removeFile(file)
    } finally {
      await saveCacheKey(null)
    }
  }

  /** Stops the writes, keeping the file. */
  const stop = () => {
    owner = null
    generation += 1
  }

  /** Stops the writes now and erases the files and the key. */
  const wipe = () => {
    stop()
    firstRestore = Promise.resolve(false)
    return run(erase)
  }

  /** The sealed text, if it belongs to the device key stored. */
  const restore = async () => {
    // A write cut short leaves its draft.
    removeFile(draft())
    if (!file.exists) return null
    const [stored, deviceId] = await Promise.all([
      loadCacheKey(),
      loadDeviceId(),
    ])
    try {
      if (!stored || stored.device !== deviceId) throw new Error('No owner')
      const text = fromBytes(seal(stored).decrypt(await file.bytes()))
      record = stored
      owner = stored.owner
      return text
    } catch {
      // Tampered, of another key, or of another device key.
      await erase()
      return null
    }
  }

  /** Seals `text` for the current owner, under the key of its device key. */
  const write = async (text: string) => {
    const current = owner!
    if (record === undefined) record = await loadCacheKey()
    // A sign-in erases the key: a key of this owner has the device key.
    if (record?.owner !== current) {
      const deviceId = await loadDeviceId()
      if (!deviceId) return
      record = {
        key: bytesToHex(getRandomBytes(32)),
        owner: current,
        device: deviceId,
      }
      await saveCacheKey(record)
    }
    const next = draft()
    await next.write(seal(record).encrypt(toBytes(text)))
    await next.move(file, { overwrite: true })
  }

  const storage = {
    getItem: () => run(restore),
    setItem: (_key: string, text: string) => {
      const generationAsked = asked.get(text)
      asked.delete(text)
      return run(async () => {
        if (owner && generationAsked === generation) await write(text)
      })
    },
    removeItem: wipe,
  }

  /** Serializes only for an owner; the text remembers its generation. */
  const serialize = (client: PersistedClient) => {
    if (!owner) return ''
    const text = serializeClient(client)
    asked.set(text, generation)
    return text
  }

  const persister: Persister = createAsyncStoragePersister({
    storage,
    key: storageKey,
    throttleTime,
    serialize,
    deserialize: deserializeClient,
  })

  const dehydrateOptions = {
    shouldDehydrateQuery: shouldPersistQuery,
    // No queue of offline writes: a write needs the network.
    shouldDehydrateMutation: () => false,
  }

  return {
    /** Options of `PersistQueryClientProvider`. */
    options: {
      persister,
      maxAge: cacheMaxAge,
      buster: cacheBuster,
      dehydrateOptions,
      // Restored reads stay in memory as long as on the phone.
      hydrateOptions: { defaultOptions: { queries: { gcTime: cacheMaxAge } } },
    } satisfies Omit<PersistQueryClientOptions, 'queryClient'>,
    /** The restore is over: it found a profile in `queries`, or not. */
    restored: (queries: QueryClient) =>
      settleRestore(queries.getQueryData(profileKey) !== undefined),
    /** Whether the start restored a profile, once the restore is over. */
    hasRestored: () => firstRestore,
    /** Writes the reads now, without waiting for the throttle. */
    flush: (queries: QueryClient) => {
      const text = serialize({
        buster: cacheBuster,
        timestamp: Date.now(),
        clientState: dehydrate(queries, dehydrateOptions),
      })
      return text ? storage.setItem(storageKey, text) : Promise.resolve()
    },
    wipe,
    stop,
    /**
     * Lets the reads of `userId` be written. Reads of another account, in
     * `queries` and on the phone, are erased first.
     */
    claim: (userId: string, queries: QueryClient) => {
      if (owner === userId) return Promise.resolve()
      let erased: Promise<unknown> = Promise.resolve()
      if (owner !== null) {
        queries.removeQueries({
          predicate: ({ queryKey }) => queryKey[0] !== profileKey[0],
        })
        erased = wipe()
      }
      generation += 1
      owner = userId
      return erased
    },
  }
}

export type OfflineCache = ReturnType<typeof createOfflineCache>
