import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

/** The scrypt cost of a password hash. */
export interface PasswordCost {
  N: number
  r: number
  p: number
}

/** The cost of the stored hashes. */
export const passwordCost: PasswordCost = { N: 2 ** 15, r: 8, p: 3 }

/**
 * Hashes and checks passwords at `cost`. The server only uses
 * `passwordCost`; the unit tests take a lighter one (`vitest.setup.ts`),
 * since each hash is slow on purpose.
 */
export function passwordHashing(cost: PasswordCost) {
  const options = { ...cost, maxmem: 64 * 1024 * 1024 }

  function derive(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(password, salt, 32, options, (error, key) => {
        if (error) reject(error)
        else resolve(key)
      })
    })
  }

  async function hashPassword(password: string) {
    const salt = randomBytes(16)
    const key = await derive(password, salt)
    return `scrypt-v1:${salt.toString('hex')}:${key.toString('hex')}`
  }

  async function verifyPassword(password: string, hash?: string) {
    const parts = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(hash ?? '')
    const actual = await derive(
      password,
      parts ? Buffer.from(parts[1]!, 'hex') : Buffer.alloc(16),
    )
    const expected = parts ? Buffer.from(parts[2]!, 'hex') : Buffer.alloc(32)
    return timingSafeEqual(actual, expected) && parts !== null
  }

  return { hashPassword, verifyPassword }
}

export const { hashPassword, verifyPassword } = passwordHashing(passwordCost)
