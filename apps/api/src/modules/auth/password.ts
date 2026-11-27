import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const options = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, options, (error, key) => {
      if (error) reject(error)
      else resolve(key)
    })
  })
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const key = await derive(password, salt)
  return `scrypt-v1:${salt.toString('hex')}:${key.toString('hex')}`
}

export async function verifyPassword(password: string, hash?: string) {
  const parts = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(hash ?? '')
  const actual = await derive(
    password,
    parts ? Buffer.from(parts[1]!, 'hex') : Buffer.alloc(16),
  )
  const expected = parts ? Buffer.from(parts[2]!, 'hex') : Buffer.alloc(32)
  return timingSafeEqual(actual, expected) && parts !== null
}
