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
  /** The bucket of `key` once expired ones are gone, or a refusal. */
  function check(key: string, now: number) {
    for (const [name, bucket] of buckets)
      if (bucket.expiresAt <= now) buckets.delete(name)
    const known = buckets.get(key)
    if (!known && buckets.size >= maxKeys)
      return { allowed: false as const, retryAfter: 5 }
    const bucket = known ?? { expiresAt: now + windowMs, count: 0 }
    if (bucket.count >= limit)
      return {
        allowed: false as const,
        retryAfter: Math.ceil((bucket.expiresAt - now) / 1000),
      }
    return { allowed: true as const, bucket }
  }
  return {
    /** Whether `key` may try now, without counting the attempt. */
    peek(
      key: string,
      now = Date.now(),
    ): { allowed: true } | { allowed: false; retryAfter: number } {
      const checked = check(key, now)
      return checked.allowed ? { allowed: true } : checked
    },
    take(
      key: string,
      now = Date.now(),
    ): { allowed: true } | { allowed: false; retryAfter: number } {
      const checked = check(key, now)
      if (!checked.allowed) return checked
      checked.bucket.count++
      buckets.set(key, checked.bucket)
      return { allowed: true }
    },
    /** Gives back the attempt of a key that succeeded. */
    release(key: string) {
      const bucket = buckets.get(key)
      if (bucket && bucket.count > 0) bucket.count--
    },
    /** Forgets the attempts of a key, after a success that proves it. */
    reset(key: string) {
      buckets.delete(key)
    },
  }
}

export type AttemptLimiter = ReturnType<typeof createAttemptLimiter>

/** A limiter and the key it counts. */
export type AttemptKey = readonly [AttemptLimiter, string]

/**
 * Takes an attempt of every key, or none: a key refused leaves the others
 * uncounted (an address at its limit does not use a child's attempts).
 */
export function takeAll(keys: readonly AttemptKey[], now = Date.now()) {
  for (const [limiter, key] of keys) {
    const checked = limiter.peek(key, now)
    if (!checked.allowed) return checked
  }
  for (const [limiter, key] of keys) limiter.take(key, now)
  return { allowed: true as const }
}

/** Forgets the attempts of every key, after a success that proves them. */
export function resetAll(keys: readonly AttemptKey[]) {
  for (const [limiter, key] of keys) limiter.reset(key)
}

/** Answers 429 with the delay before the next attempt. */
export function refuseAttempt(
  reply: FastifyReply,
  { retryAfter }: { retryAfter: number },
) {
  reply.header('Retry-After', retryAfter)
  return reply.status(429).send({ error: { code: 'TOO_MANY_ATTEMPTS' } })
}
