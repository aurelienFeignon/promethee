import type { FastifyReply } from 'fastify'

/**
 * Counts the attempts of a key (an address, an account) over a window. At
 * most `maxKeys` keys are followed: past that, a new key waits 5 seconds.
 */
export function createAttemptLimiter({
  limit,
  windowMs,
  maxKeys = 1000,
}: {
  limit: number
  windowMs: number
  maxKeys?: number
}) {
  const buckets = new Map<string, { expiresAt: number; count: number }>()
  return {
    take(
      key: string,
      now = Date.now(),
    ): { allowed: true } | { allowed: false; retryAfter: number } {
      for (const [name, bucket] of buckets)
        if (bucket.expiresAt <= now) buckets.delete(name)
      const known = buckets.get(key)
      if (!known && buckets.size >= maxKeys)
        return { allowed: false, retryAfter: 5 }
      const bucket = known ?? { expiresAt: now + windowMs, count: 0 }
      if (bucket.count >= limit)
        return {
          allowed: false,
          retryAfter: Math.ceil((bucket.expiresAt - now) / 1000),
        }
      bucket.count++
      buckets.set(key, bucket)
      return { allowed: true }
    },
    /** Gives back the attempt of a key that succeeded. */
    release(key: string) {
      const bucket = buckets.get(key)
      if (bucket && bucket.count > 0) bucket.count--
    },
  }
}

export type AttemptLimiter = ReturnType<typeof createAttemptLimiter>

/** Answers 429 with the delay before the next attempt. */
export function refuseAttempt(
  reply: FastifyReply,
  { retryAfter }: { retryAfter: number },
) {
  reply.header('Retry-After', retryAfter)
  return reply.status(429).send({ error: { code: 'TOO_MANY_ATTEMPTS' } })
}
