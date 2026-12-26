import { describe, expect, it, vi } from 'vitest'
import type * as Password from './password'

// The other tests hash at a lighter cost (`vitest.setup.ts`): here, the
// module the server runs.
const actual = await vi.importActual<typeof Password>('./password')

describe('password hashing', () => {
  it('stores a salted scrypt hash at the production cost', async () => {
    expect(actual.passwordCost).toEqual({ N: 2 ** 15, r: 8, p: 3 })
    const hash = await actual.hashPassword('correct horse battery')
    expect(hash).toMatch(/^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{64}$/)
    expect(await actual.hashPassword('correct horse battery')).not.toBe(hash)
    expect(await actual.verifyPassword('correct horse battery', hash)).toBe(
      true,
    )
    expect(await actual.verifyPassword('wrong horse battery', hash)).toBe(false)
  })

  it('refuses a missing or malformed hash, and a hash of another cost', async () => {
    expect(await actual.verifyPassword('anything')).toBe(false)
    expect(await actual.verifyPassword('anything', 'plain:text')).toBe(false)
    const light = actual.passwordHashing({ N: 2 ** 10, r: 8, p: 1 })
    const hash = await light.hashPassword('correct horse battery')
    expect(await light.verifyPassword('correct horse battery', hash)).toBe(true)
    expect(await actual.verifyPassword('correct horse battery', hash)).toBe(
      false,
    )
  })
})
