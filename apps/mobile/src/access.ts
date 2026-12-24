/**
 * Cloudflare Access (ADR 0004). The Access login runs in a WebView; once
 * it lands back on the workshop, the CF_Authorization token is read from
 * the cookies of the page and sent with every request in the
 * `cf-access-token` header documented by Cloudflare for clients that are
 * not browsers.
 */

/** Page of the API that Access protects like any other. */
export function accessProbeUrl(server: string) {
  return `${server}/api/v1/info`
}

const jwtPattern = /^[\w-]+\.[\w-]+\.[\w-]+$/

/**
 * Script run in each page of the WebView: on the workshop only, it posts
 * the Access token, or null when the cookie is HttpOnly and unreadable.
 */
export function accessCookieScript(server: string) {
  return `(function () {
  if (window.location.origin !== ${JSON.stringify(server)}) return;
  var match = document.cookie.match(/(?:^|;\\s*)CF_Authorization=([^;]+)/);
  window.ReactNativeWebView.postMessage(JSON.stringify({ accessToken: match ? match[1] : null }));
})();
true;`
}

/**
 * Token of a message posted by `accessCookieScript`: undefined when the
 * message does not come from the workshop or is malformed.
 */
export function readAccessMessage(
  data: string,
  pageUrl: string,
  server: string,
): { token: string | null } | undefined {
  if (pageUrl !== server && !pageUrl.startsWith(server + '/')) return undefined
  let message: unknown
  try {
    message = JSON.parse(data)
  } catch {
    return undefined
  }
  if (typeof message !== 'object' || message === null) return undefined
  const token = (message as { accessToken?: unknown }).accessToken
  if (token === null) return { token: null }
  return typeof token === 'string' && jwtPattern.test(token)
    ? { token }
    : undefined
}

/**
 * Expiry in milliseconds read from the token, unverified: Cloudflare
 * checks the signature, the app only plans when to sign in again.
 */
export function accessExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload)) as { exp?: unknown }
    return typeof exp === 'number' ? exp * 1000 : null
  } catch {
    return null
  }
}

/** Margin before the expiry at which Access is opened again. */
const expiryMarginMs = 60 * 1000

export function accessExpired(
  pass: { token: string | null; expiresAt: number | null },
  now: number,
) {
  return pass.expiresAt !== null && pass.expiresAt - expiryMarginMs <= now
}
