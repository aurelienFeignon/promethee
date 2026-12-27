import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { errorCode } from '@promethee/api-client'
import type { DeviceSignIn, Profile } from '@promethee/api-client'
import { accessExpired, accessExpiry } from '../access'
import { createMobileClient } from '../api'
import type { MobileClient } from '../api'
import { deviceKeyRotationMs } from '../config'
import { keptProfile } from '../cache'
import { contentStaleTime } from '../learning/queries'
import type { NetworkStatus } from '../network'
import type { OfflineCache } from '../offline'
import { forgetPrivilege, missingPrivilege } from '../privileges'
import { loadState, saveAccess, saveDevice } from '../storage'
import type { AccessPass, DeviceCredentials } from '../storage'

/**
 * Steps of the app: pass Cloudflare Access, sign the device in, then use
 * the workshop. `unreachable` waits for the network.
 */
export type Phase =
  | { name: 'loading' }
  | { name: 'access'; expired: boolean }
  | { name: 'unreachable'; error: unknown }
  | { name: 'signIn' }
  | { name: 'home' }

export const profileKey = ['profile'] as const

/** Options of the profile, kept 5 minutes like published content. */
export const profileQuery = (client: MobileClient) => ({
  queryKey: profileKey,
  ...keptProfile,
  queryFn: ({ signal }: { signal: AbortSignal }) => client.getProfile(signal),
  staleTime: contentStaleTime,
})

/** Profile of the signed-in account. */
export function useProfile(client: MobileClient) {
  return useQuery(profileQuery(client))
}

/**
 * State of the connection to the workshop at `server`. The secrets live in
 * the secure store; this hook keeps a copy in memory for the headers. The
 * reads kept on the phone (`cache`) end with the device key; `network`
 * hears the probe of the start.
 */
export function useSession(
  server: string,
  getLanguage: () => string,
  { cache, network }: { cache: OfflineCache; network: NetworkStatus },
) {
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [restored, setRestored] = useState(false)
  const access = useRef<AccessPass | null>(null)
  const device = useRef<DeviceCredentials | null>(null)
  const language = useRef(getLanguage)
  useEffect(() => {
    language.current = getLanguage
  })

  const client = useMemo(
    () =>
      createMobileClient(
        server,
        () => language.current(),
        () => ({
          accessToken: access.current?.token ?? null,
          deviceToken: device.current?.token ?? null,
        }),
      ),
    [server],
  )

  /**
   * Forgets the key and every read of the account, in memory and, by
   * `erased`, on the phone. Sign-in opens even if the store fails.
   */
  const forgetDevice = useCallback(
    async (queries: QueryClient, erased = cache.wipe()) => {
      device.current = null
      queries.clear()
      try {
        await Promise.all([erased, saveDevice(null)])
      } finally {
        setPhase({ name: 'signIn' })
      }
    },
    [cache],
  )

  const reopenAccess = useCallback(async () => {
    access.current = null
    await saveAccess(null)
    setPhase({ name: 'access', expired: true })
  }, [])

  /**
   * Reaches the API, renews an old key, then opens home or sign-in. Out of
   * reach, a signed-in device opens home on the reads kept on the phone.
   */
  const probe = useCallback(async () => {
    const error = await network.probe(() => client.getInfo())
    if (error) {
      const code = errorCode(error)
      if (code === 'ACCESS_REQUIRED') return reopenAccess()
      if (
        code === 'NETWORK_ERROR' &&
        device.current &&
        (await cache.hasRestored())
      )
        return setPhase({ name: 'home' })
      return setPhase({ name: 'unreachable', error })
    }
    const key = device.current
    if (key && Date.now() - key.issuedAt >= deviceKeyRotationMs) {
      try {
        const next = await client.rotateDeviceKey()
        const renewed = {
          id: next.device.id,
          token: next.token,
          issuedAt: Date.now(),
        }
        // Stored before its first use, which retires the old key.
        await saveDevice(renewed)
        device.current = renewed
      } catch {
        // The server keeps the old key until the new one is used: a lost
        // reply or a failed save leaves this device signed in with it.
      }
    }
    setPhase(device.current ? { name: 'home' } : { name: 'signIn' })
  }, [client, reopenAccess, network, cache])

  // Restores the stored Access pass and device key once, at start.
  useEffect(() => {
    let active = true
    void loadState().then((state) => {
      if (!active) return
      access.current = state.access
      device.current = state.device
      setRestored(true)
      if (!state.access || accessExpired(state.access, Date.now()))
        setPhase({ name: 'access', expired: state.access !== null })
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (restored && phase.name === 'loading') void probe()
  }, [restored, phase.name, probe])

  return {
    phase,
    client,
    /** The WebView reached the workshop: checks the API with the token. */
    async accessPassed(token: string | null) {
      access.current = { token, expiresAt: token ? accessExpiry(token) : null }
      try {
        await client.getInfo()
      } catch (error) {
        access.current = null
        throw error
      }
      await saveAccess(access.current)
      setPhase(device.current ? { name: 'home' } : { name: 'signIn' })
    },
    retry: () => setPhase({ name: 'loading' }),
    async signIn(payload: DeviceSignIn, queries: QueryClient) {
      // Its errors reach handleError through the mutation cache.
      const result = await client.signInDevice(payload)
      // Nothing read before this account may show or stay on the phone;
      // home lets its reads be written (`claim`).
      await cache.wipe()
      queries.clear()
      device.current = {
        id: result.device.id,
        token: result.token,
        issuedAt: Date.now(),
      }
      await saveDevice(device.current)
      queries.setQueryData<Profile>(profileKey, result.profile)
      setPhase({ name: 'home' })
    },
    /**
     * Revokes the key of this device, then forgets it. The reads kept on
     * the phone go first, even when the revocation fails.
     */
    async signOut(queries: QueryClient) {
      const erased = cache.wipe()
      await erased
      const key = device.current
      if (key) {
        try {
          await client.revokeDevice(key.id)
        } catch (error) {
          // Already revoked: the key is useless, forget it anyway.
          if (!['UNAUTHENTICATED', 'NOT_FOUND'].includes(errorCode(error)))
            throw error
        }
      }
      await forgetDevice(queries, erased)
    },
    /**
     * Errors of the workshop requests that end the Access pass or the key.
     * A privilege refused drops the reads it gave, on the phone too, and
     * reloads the profile with what is still granted.
     */
    async handleError(error: unknown, queries: QueryClient) {
      const code = errorCode(error)
      const privilege = missingPrivilege(error)
      if (code === 'ACCESS_REQUIRED') await reopenAccess()
      else if (code === 'UNAUTHENTICATED' && device.current)
        await forgetDevice(queries)
      else if (privilege) {
        forgetPrivilege(queries, privilege, error)
        void queries.invalidateQueries({ queryKey: profileKey })
        await cache.flush(queries)
      }
    },
  }
}
