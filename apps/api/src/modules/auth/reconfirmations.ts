import { reconfirmationMinutes } from '@promethee/contracts'

/**
 * Reconfirmations of an adult's password, by session or device key: valid
 * 10 minutes, asked to grant a privilege or to add a provider key.
 */
export function createReconfirmations() {
  const until = new Map<string, number>()
  return {
    /** Records a reconfirmation and returns its end. */
    confirm(credential: string, now = Date.now()) {
      for (const [key, end] of until) if (end <= now) until.delete(key)
      const end = now + reconfirmationMinutes * 60_000
      until.set(credential, end)
      return end
    },
    isFresh: (credential: string, now = Date.now()) =>
      (until.get(credential) ?? 0) > now,
  }
}

export type Reconfirmations = ReturnType<typeof createReconfirmations>
