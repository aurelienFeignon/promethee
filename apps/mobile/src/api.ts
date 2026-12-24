import { createApiClient } from '@promethee/api-client'

/** Credentials of the current requests, kept in memory by the session. */
export interface Credentials {
  accessToken: string | null
  deviceToken: string | null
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
