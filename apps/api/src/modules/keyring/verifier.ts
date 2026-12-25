import type { EnabledAiProvider } from '@promethee/contracts'

/** Answer of a provider to a key: kept, refused, or not checked. */
export type KeyCheck = 'valid' | 'refused' | 'unavailable'
export type KeyVerifier = (
  provider: EnabledAiProvider,
  apiKey: string,
) => Promise<KeyCheck>

export const anthropicModelsUrl = 'https://api.anthropic.com/v1/models?limit=1'

/**
 * Checks a key by a light call to its provider: the list of models, which
 * spends no token. 401 and 403 refuse the key; any other answer, a network
 * failure or the delay passed leave it unchecked, and it is not stored.
 */
export function createKeyVerifier({
  fetch = globalThis.fetch,
  timeoutMs = 5000,
}: { fetch?: typeof globalThis.fetch; timeoutMs?: number } = {}): KeyVerifier {
  return async (_provider, apiKey) => {
    try {
      const response = await fetch(anthropicModelsUrl, {
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      })
      await response.body?.cancel()
      if (response.ok) return 'valid'
      return response.status === 401 || response.status === 403
        ? 'refused'
        : 'unavailable'
    } catch {
      return 'unavailable'
    }
  }
}

/**
 * Stand-in for the end-to-end tests, chosen by `PROMETHEE_TEST_KEY_VERIFIER`
 * and refused in production: no call leaves the machine. A key containing
 * `refused` or `unreachable` gets that answer; any other is kept.
 */
export const stubKeyVerifier: KeyVerifier = async (_provider, apiKey) =>
  apiKey.includes('refused')
    ? 'refused'
    : apiKey.includes('unreachable')
      ? 'unavailable'
      : 'valid'
