import { describe, expect, it } from 'vitest'
import { createAttemptLimiter } from './attempts'

describe('createAttemptLimiter', () => {
  it('counts the attempts of a key over its window', () => {
    const limiter = createAttemptLimiter({ limit: 2, windowMs: 1000 })
    expect(limiter.take('a', 0)).toEqual({ allowed: true })
    expect(limiter.take('a', 100)).toEqual({ allowed: true })
    expect(limiter.take('a', 500)).toEqual({ allowed: false, retryAfter: 1 })
    expect(limiter.take('b', 500)).toEqual({ allowed: true })
    // The window over, the key starts again.
    expect(limiter.take('a', 1000)).toEqual({ allowed: true })
  })

  it('makes a new key wait once it follows too many', () => {
    const limiter = createAttemptLimiter({
      limit: 1,
      windowMs: 1000,
      maxKeys: 1,
    })
    expect(limiter.take('a', 0)).toEqual({ allowed: true })
    expect(limiter.take('b', 0)).toEqual({ allowed: false, retryAfter: 5 })
  })

  it('gives back the attempt of a success', () => {
    const limiter = createAttemptLimiter({ limit: 1, windowMs: 1000 })
    expect(limiter.take('a', 0)).toEqual({ allowed: true })
    limiter.release('a')
    // An unknown or empty key has nothing to give back.
    limiter.release('a')
    limiter.release('b')
    expect(limiter.take('a', 0)).toEqual({ allowed: true })
    expect(limiter.take('a', 0)).toEqual({ allowed: false, retryAfter: 1 })
  })
})
