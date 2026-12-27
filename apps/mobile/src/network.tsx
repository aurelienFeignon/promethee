import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from 'react-i18next'
import { focusManager, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { errorCode } from '@promethee/api-client'
import type { ApiError } from '@promethee/api-client'
import { Message } from './components/ui'

/**
 * Whether the workshop answers, as the requests of the app tell it: a
 * network error means it is out of reach, any reply that it answers again,
 * even an error from the API. A request sent before the last reply tells
 * nothing new when it fails. The status is never stored.
 */
export function createNetworkStatus() {
  let offline = false
  // Order of the requests and replies: a counter, finer than a clock.
  let sequence = 0
  let lastReply = 0
  const listeners = new Set<() => void>()
  const set = (next: boolean) => {
    if (next === offline) return
    offline = next
    listeners.forEach((listener) => listener())
  }
  /** A request starts: the number to give back when it settles. */
  const start = () => (sequence += 1)
  /**
   * Outcome of the request numbered `sent`: its error, or nothing once it
   * succeeded. An error raised on the phone, before any request, tells
   * nothing.
   */
  const settled = (sent: number, error?: unknown) => {
    if (errorCode(error) === 'NETWORK_ERROR') {
      if (sent > lastReply) set(true)
    } else if (error === undefined || (error as ApiError).status) {
      lastReply = start()
      set(false)
    }
  }
  return {
    start,
    settled,
    /**
     * Sends a request outside the cache, such as a probe: its error, or
     * undefined once it succeeded.
     */
    probe: async (request: () => Promise<unknown>) => {
      const sent = start()
      try {
        await request()
        settled(sent)
        return undefined
      } catch (error) {
        settled(sent, error)
        return error
      }
    },
    /** Follows every query and mutation of the client. */
    watch: (queries: QueryClient) => {
      const sent = new WeakMap<object, number>()
      queries.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated') return
        const { action, query } = event
        if (action.type === 'fetch') sent.set(query, start())
        // A write of the app in the cache is no reply.
        else if (action.type === 'success' && !action.manual)
          settled(sent.get(query) ?? 0)
        else if (action.type === 'error')
          settled(sent.get(query) ?? 0, action.error)
      })
      queries.getMutationCache().subscribe((event) => {
        if (event.type !== 'updated') return
        const { action, mutation } = event
        if (action.type === 'pending') sent.set(mutation, start())
        else if (action.type === 'success') settled(sent.get(mutation) ?? 0)
        else if (action.type === 'error')
          settled(sent.get(mutation) ?? 0, action.error)
      })
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    isOffline: () => offline,
  }
}

export type NetworkStatus = ReturnType<typeof createNetworkStatus>

/** The network status of the app, set by its root. */
export const Network = createContext<NetworkStatus | null>(null)

/** Whether the workshop is out of reach, as the last requests told. */
export function useOffline() {
  const network = useContext(Network)
  if (!network) throw new Error('useOffline needs a Network provider')
  return useSyncExternalStore(network.subscribe, network.isOffline)
}

/**
 * Non-blocking notice of a lost network, announced politely. Back in the
 * foreground, the app sends `probe`, outside the cache, and asks again
 * what failed: the first reply hides the notice.
 */
export function OfflineNotice({ probe }: { probe: () => Promise<unknown> }) {
  const { t } = useTranslation('mobile')
  const network = useContext(Network)!
  const offline = useOffline()
  const queries = useQueryClient()
  useEffect(() => {
    if (!offline) return
    return focusManager.subscribe((focused) => {
      if (!focused) return
      void network.probe(probe)
      void queries.refetchQueries(
        { type: 'active', predicate: ({ state }) => state.status === 'error' },
        { throwOnError: false, cancelRefetch: false },
      )
    })
  }, [offline, network, probe, queries])
  return offline ? <Message tone="warning">{t('offline')}</Message> : null
}
