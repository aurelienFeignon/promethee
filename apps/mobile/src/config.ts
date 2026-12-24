// HTTPS only; plain HTTP is accepted for a development API on this machine
// or on the host of the Android emulator.
const serverPattern =
  /^(?:https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}|http:\/\/(?:localhost|127\.0\.0\.1|10\.0\.2\.2))(?::\d{1,5})?$/

/** The server address without trailing slash, or null when it is invalid. */
export function normalizeServerUrl(value: string | undefined): string | null {
  const url = (value ?? '').trim().replace(/\/+$/, '').toLowerCase()
  return serverPattern.test(url) ? url : null
}

/**
 * Address of the workshop site that serves `/api/v1`, set at build time by
 * EXPO_PUBLIC_API_URL (README, `.env.example`). There is no default: an
 * app built without it shows an error instead of guessing a server.
 */
export const configuredServer = {
  raw: process.env.EXPO_PUBLIC_API_URL,
  url: normalizeServerUrl(process.env.EXPO_PUBLIC_API_URL),
}

/** A device key older than this is replaced at the next start. */
export const deviceKeyRotationMs = 30 * 24 * 60 * 60 * 1000
