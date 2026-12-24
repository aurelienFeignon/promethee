import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react'
import { AppState } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { errorCode } from '@promethee/api-client'
import type { ApiError } from '@promethee/api-client'
import { Message } from './components/ui'
import { profileKey } from './session/useSession'

/**
 * Whether the workshop answers, as the requests of the app tell it: a
 * network error means it is out of reach, any reply that it answers again,
 * even an error from the API. Nothing is kept on the phone.
 */
export function createNetworkStatus() {
  let offline = false
  const listeners = new Set<() => void>()
  const set = (next: boolean) => {
    if (next === offline) return
    offline = next
    listeners.forEach((listener) => listener())
  }
  return {
    /**
     * Outcome of a request: its error, or nothing once it succeeded. An
     * error raised on the phone, before any request, tells nothing.
     */
    settled: (error?: unknown) => {
      if (errorCode(error) === 'NETWORK_ERROR') set(true)
      else if (error === undefined || (error as ApiError).status) set(false)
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

function useNetwork() {
  const network = useContext(Network)
  if (!network) throw new Error('useOffline needs a Network provider')
  return network
}

/** True while the last request could not reach the workshop. */
export function useOffline() {
  const network = useNetwork()
  return useSyncExternalStore(network.subscribe, network.isOffline)
}

/**
 * Non-blocking notice of a lost network, announced politely. Back in the
 * foreground, the app asks again what failed, and the profile as a probe:
 * the first reply hides the notice.
 */
export function OfflineNotice() {
  const { t } = useTranslation('mobile')
  const offline = useOffline()
  const queries = useQueryClient()
  useEffect(() => {
    if (!offline) return
    const subscription = AppState.addEventListener('change', (status) => {
      if (status !== 'active') return
      void queries.refetchQueries(
        {
          type: 'active',
          predicate: ({ queryKey, state }) =>
            state.status === 'error' || queryKey[0] === profileKey[0],
        },
        { throwOnError: false, cancelRefetch: false },
      )
    })
    return () => subscription.remove()
  }, [offline, queries])
  return offline ? <Message tone="warning">{t('offline')}</Message> : null
}
