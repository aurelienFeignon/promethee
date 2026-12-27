import { ConflictError, createApiClient } from '@promethee/api-client'

/** Credentials of the current requests, kept in memory by the session. */
export interface Credentials {
  accessToken: string | null
  deviceToken: string | null
}

/** Longest wait for the reply of a request, network included. */
export const requestTimeoutMs = 15_000

/**
 * Longest wait for a library upload: up to 5 Mio sent from a phone, which
 * a slow mobile network takes far longer than 15 s to carry.
 */
export const uploadTimeoutMs = 120_000

/** Signals that bound a request by a deadline of their own. */
const deadlines = new WeakSet<AbortSignal>()

/**
 * Longest wait for the stream of an assistant turn: twice the 60 s a turn
 * may last on the server (ADR 0006, T3), which pings every 25 s.
 */
export const streamTimeoutMs = 120_000

/**
 * Signal that gives up after `timeoutMs`, in place of the timeout of a
 * request: an upload or a stream passes it to wait longer. `signal`, when
 * given, still aborts it before.
 */
export function deadline(timeoutMs: number, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(timeoutMs)
  const bound = signal ? AbortSignal.any([signal, timeout]) : timeout
  deadlines.add(bound)
  return bound
}

/**
 * Fetch that gives up after `timeoutMs`: a phone may keep a request
 * hanging on a lost network. The caller's signal still aborts it, and a
 * `deadline` replaces the timeout. React Native provides
 * `AbortSignal.timeout` and `AbortSignal.any`.
 */
export const timeoutFetch =
  (timeoutMs: number): typeof fetch =>
  (input, init = {}) => {
    // Read when called: the tests replace the global fetch.
    if (init.signal && deadlines.has(init.signal))
      return globalThis.fetch(input, init)
    const timeout = AbortSignal.timeout(timeoutMs)
    return globalThis.fetch(input, {
      ...init,
      signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
    })
  }

/**
 * Client of the workshop API for the app: the device key in
 * `Authorization: Bearer` and the Access token in `cf-access-token`. The
 * API never sees an Origin, so its CSRF check does not apply to the key.
 */
export function createMobileClient(
  server: string,
  getLanguage: () => string,
  getCredentials: () => Credentials,
) {
  return createApiClient({
    baseUrl: server,
    getLanguage,
    behindAccess: true,
    // A request past its timeout fails as a network error.
    fetch: timeoutFetch(requestTimeoutMs),
    // The WebView and the app share their cookies on Android: an HttpOnly
    // CF_Authorization cookie then still reaches Cloudflare.
    credentials: 'include',
    getHeaders: () => {
      const { accessToken, deviceToken } = getCredentials()
      const headers: Record<string, string> = {}
      if (accessToken) headers['cf-access-token'] = accessToken
      if (deviceToken) headers.Authorization = `Bearer ${deviceToken}`
      return headers
    },
  })
}

export type MobileClient = ReturnType<typeof createMobileClient>

/**
 * Newer state sent back with a 409, already checked by the client against
 * the conflict schema of the route; null for any other outcome.
 */
export function conflictCurrent<T = object>(error: unknown): T | null {
  return error instanceof ConflictError ? (error.current as T) : null
}
