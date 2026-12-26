import { parentCodeAttempts } from '@promethee/contracts'
import type { AccountsRepository } from '@promethee/database'
import type { Actor } from '../access/access.js'
import { createAttemptLimiter, takeAll } from '../auth/attempts.js'
import { verifyPassword } from '../auth/password.js'
import { refuse } from '../refusal.js'
import type { Refusal } from '../refusal.js'

/** The session a parent code is typed in. */
export interface SessionInfo {
  /** Hash of the cookie or of the device key of the request. */
  credential: string
  /** Source address, for the attempt limit of the parent code. */
  address?: string
}

/**
 * The parent code of a guardian, typed on the child's device (ADR 0003,
 * A8): 5 tries a quarter of an hour per child, twice that per address.
 * One checker serves the assistant (T5, T6), the templates (T7) and the
 * journal « who started » (T8), under the same limits.
 */
export function createParentCodeChecker({
  accounts,
}: {
  accounts?: Pick<AccountsRepository, 'parentCodes'>
}) {
  const codeLimit = { limit: parentCodeAttempts, windowMs: 15 * 60_000 }
  const codesByChild = createAttemptLimiter(codeLimit)
  const codesByAddress = createAttemptLimiter({
    ...codeLimit,
    limit: parentCodeAttempts * 2,
  })

  return {
    /** Whether `guardianId` has set a parent code. */
    async hasCode(guardianId: string) {
      return (await (accounts?.parentCodes([guardianId]) ?? [])).length > 0
    },
    /**
     * The guardian of the child whose code it is, or a refusal. A right
     * code proves the session: the child's attempts start again, and the
     * address gets back the one it used; never more.
     */
    async check(
      actor: Actor,
      code: string | undefined,
      session: SessionInfo,
    ): Promise<Refusal | { confirmedBy: string }> {
      if (!code) return refuse(400, 'PARENT_CODE_REQUIRED')
      const codes = await (accounts?.parentCodes(actor.guardianIds) ?? [])
      if (!codes.length) return refuse(409, 'PARENT_CODE_UNSET')
      // The address is checked before the child's attempt is used (A8).
      const keys = [
        ...(session.address
          ? [[codesByAddress, session.address] as const]
          : []),
        [codesByChild, actor.id] as const,
      ]
      const attempt = takeAll(keys)
      if (!attempt.allowed)
        return {
          ...refuse(429, 'TOO_MANY_ATTEMPTS'),
          retryAfter: attempt.retryAfter,
        }
      // Every code is checked, the first matching one kept.
      const matches = await Promise.all(
        codes.map(({ hash }) => verifyPassword(code, hash)),
      )
      const confirmedBy = codes[matches.indexOf(true)]?.id
      if (!confirmedBy) return refuse(400, 'PARENT_CODE_INVALID')
      codesByChild.reset(actor.id)
      if (session.address) codesByAddress.release(session.address)
      return { confirmedBy }
    },
  }
}

export type ParentCodeChecker = ReturnType<typeof createParentCodeChecker>
