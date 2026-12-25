import type { AiProvider } from '@promethee/contracts'

/** Answer of a provider to a key: kept, refused, or not checked. */
export type KeyCheck = 'valid' | 'refused' | 'unavailable'
/** The logger of the request: a check left undone is told there. */
export interface CheckLog {
  warn: (details: { provider: string; cause: string }, message: string) => void
}
export type KeyVerifier = (
  provider: AiProvider,
  apiKey: string,
  log: CheckLog,
) => Promise<KeyCheck>

export const anthropicModelsUrl = 'https://api.anthropic.com/v1/models?limit=1'

/**
 * Checks a key by a light call to its provider: the list of models, which
 * spends no token. 401 and 403 refuse the key; any other answer, a network
 * failure or the delay passed leave it unchecked, and it is not stored:
 * the warning names the HTTP status or the error name only, never the
 * error itself nor the headers, which carry the key.
 */
export function createKeyVerifier({
  fetch = globalThis.fetch,
  timeoutMs = 5000,
}: { fetch?: typeof globalThis.fetch; timeoutMs?: number } = {}): KeyVerifier {
  return async (provider, apiKey, log) => {
    const unchecked = (cause: string) => {
      log.warn({ provider, cause }, 'Provider key not checked')
      return 'unavailable' as const
    }
    try {
      const response = await fetch(anthropicModelsUrl, {
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      })
      await response.body?.cancel()
      if (response.ok) return 'valid'
      if (response.status === 401 || response.status === 403) return 'refused'
      return unchecked(`HTTP ${response.status}`)
    } catch (error) {
      return unchecked(error instanceof Error ? error.name : 'unknown')
    }
  }
}

/**
 * Stand-in for the end-to-end tests, chosen by `PROMETHEE_TEST_KEY_VERIFIER`
 * and accepted under NODE_ENV=test only: no call leaves the machine. A key containing
 * `refused` or `unreachable` gets that answer; any other is kept.
 */
export const stubKeyVerifier: KeyVerifier = async (_provider, apiKey) =>
  apiKey.includes('refused')
    ? 'refused'
    : apiKey.includes('unreachable')
      ? 'unavailable'
      : 'valid'
