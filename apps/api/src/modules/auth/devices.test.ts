import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { maxDevicesPerAccount } from '@promethee/contracts'
import { createHarness, origin } from '../../test/harness'
import { hashPassword } from './password'

const password = 'device-test-password'
const logs: string[] = []
let harness: Awaited<ReturnType<typeof createHarness>>
let address = 0

/** Each test signs in from its own address, under its own attempt limit. */
function nextAddress() {
  return `10.9.0.${++address}`
}

function signInDevice(
  email: string,
  {
    supplied = password,
    deviceName = 'Pixel de Louve',
    source,
    remoteAddress = nextAddress(),
  }: {
    supplied?: string
    deviceName?: string
    source?: string
    remoteAddress?: string
  } = {},
) {
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/auth/devices',
    remoteAddress,
    headers: source ? { origin: source } : {},
    payload: { email, password: supplied, deviceName },
  })
}

/**
 * Issues a key as the sign-in does, without its password check: scrypt
 * on every key would slow the suite, the sign-in tests cover it.
 */
async function newDevice(email: string, deviceName = 'Pixel de Louve') {
  const { auth } = harness.database
  const token = randomBytes(32).toString('hex')
  const device = await auth.createDevice(
    (await auth.findAccount({ email: email }))!.id,
    deviceName,
    createHash('sha256').update(token).digest('hex'),
    new Date(),
    maxDevicesPerAccount,
  )
  return { token, device: device! }
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}` })

function get(url: string, headers: Record<string, string>) {
  return harness.app.inject({ url: '/api/v1' + url, headers })
}

async function createAccount(email: string, role: 'PARENT' | 'CHILD') {
  return harness.database.auth.createAccount({
    email,
    displayName: email.startsWith('papa') ? 'Papa' : 'Louve',
    role,
    passwordHash: await hashPassword(password),
  })
}

beforeAll(async () => {
  harness = await createHarness(
    (database) => ({ curriculum: database.curriculum }),
    [origin],
    logs,
  )
  await createAccount('louve@example.com', 'PARENT')
  await createAccount('papa@example.com', 'PARENT')
})

afterAll(() => harness?.close())

describe('device sign-in', () => {
  it('returns a key once and accepts native clients without an Origin', async () => {
    const response = await signInDevice('Louve@Example.com ')
    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body).toMatchObject({
      token: expect.stringMatching(/^[a-f0-9]{64}$/),
      device: { name: 'Pixel de Louve', current: true },
      profile: { displayName: 'Louve', role: 'PARENT' },
    })
    expect(response.headers['set-cookie']).toBeUndefined()
    expect(response.headers['cache-control']).toBe('no-store')
    expect((await get('/me', bearer(body.token))).json()).toEqual(body.profile)
  })

  it('refuses a foreign page and accepts the allowed origin', async () => {
    const foreign = await signInDevice('louve@example.com', {
      source: 'https://elsewhere.example',
    })
    expect(foreign.statusCode).toBe(403)
    expect(
      (await signInDevice('louve@example.com', { source: origin })).statusCode,
    ).toBe(201)
  })

  it('rejects wrong credentials and invalid device names', async () => {
    const wrong = await signInDevice('louve@example.com', {
      supplied: 'incorrect',
    })
    expect(wrong.statusCode).toBe(401)
    expect(wrong.json()).toEqual({ error: { code: 'INVALID_CREDENTIALS' } })
    expect((await signInDevice('missing@example.com')).json()).toEqual(
      wrong.json(),
    )
    for (const deviceName of ['   ', 'x'.repeat(65)])
      expect(
        (await signInDevice('louve@example.com', { deviceName })).statusCode,
      ).toBe(400)
  })

  it('shares the attempt limit of the browser sign-in', async () => {
    const remoteAddress = nextAddress()
    for (let attempt = 0; attempt < 10; attempt++)
      expect(
        (
          await signInDevice('louve@example.com', {
            supplied: 'incorrect',
            remoteAddress,
          })
        ).statusCode,
      ).toBe(401)
    const blocked = await signInDevice('louve@example.com', { remoteAddress })
    expect(blocked.statusCode).toBe(429)
    expect(blocked.json()).toEqual({ error: { code: 'TOO_MANY_ATTEMPTS' } })
    const browser = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      remoteAddress,
      headers: { origin },
      payload: { email: 'louve@example.com', password },
    })
    expect(browser.statusCode).toBe(429)
  })

  it('limits the active keys of an account', async () => {
    const email = 'many@example.com'
    await createAccount(email, 'PARENT')
    const first = await newDevice(email, 'Device 0')
    for (let index = 1; index < maxDevicesPerAccount; index++)
      await newDevice(email, `Device ${index}`)
    const refused = await signInDevice(email)
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({
      error: { code: 'DEVICE_LIMIT', params: { limit: maxDevicesPerAccount } },
    })
    // A revoked key frees its place.
    await harness.app.inject({
      method: 'DELETE',
      url: `/api/v1/auth/devices/${first.device.id}`,
      headers: bearer(first.token),
    })
    expect((await signInDevice(email)).statusCode).toBe(201)
  }, 60_000)
})

describe('device keys', () => {
  it('authenticate reads and writes without Origin, and only by themselves', async () => {
    const { token } = await newDevice('louve@example.com')
    const write = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/me/photo',
      headers: bearer(token),
      payload: { image: null },
    })
    expect(write.statusCode).toBe(200)

    const { cookie } = await harness.signIn('CHILD')
    // A session cookie still needs an allowed Origin to write.
    expect(
      (
        await harness.app.inject({
          method: 'POST',
          url: '/api/v1/me/photo',
          headers: { cookie },
          payload: { image: null },
        })
      ).statusCode,
    ).toBe(403)
    // A Bearer header replaces the cookie: a bad key is refused even next
    // to a valid session.
    for (const authorization of [
      'Bearer ' + 'f'.repeat(64),
      'Bearer ' + token.toUpperCase(),
      'bearer ' + token.slice(1),
    ])
      expect((await get('/me', { authorization, cookie })).statusCode).toBe(401)
    // Other schemes, which a browser may replay from its cache, neither
    // authenticate nor lift the origin check.
    for (const authorization of ['Basic ' + token, token, '']) {
      expect((await get('/me', { authorization, cookie })).statusCode).toBe(200)
      expect((await get('/me', { authorization })).statusCode).toBe(401)
      const logout = await harness.app.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: { authorization, cookie, origin: 'https://elsewhere.example' },
      })
      expect(logout.statusCode).toBe(403)
    }
    expect((await get('/me', { cookie })).statusCode).toBe(200)
    expect((await get('/me', {})).statusCode).toBe(401)
    expect((await get('/me/progress', bearer(token))).statusCode).toBe(200)
  })

  it('lists the devices of the account only, marking the current one', async () => {
    const louve = await newDevice('louve@example.com', 'Tablette atelier')
    const papa = await newDevice('papa@example.com', 'Téléphone de Papa')
    const listed = (await get('/auth/devices', bearer(louve.token))).json<
      { id: string; name: string; current: boolean; lastUsedAt: string }[]
    >()
    expect(listed.find((device) => device.id === louve.device.id)).toEqual(
      expect.objectContaining({ name: 'Tablette atelier', current: true }),
    )
    expect(listed.filter((device) => device.current)).toHaveLength(1)
    expect(listed.some((device) => device.id === papa.device.id)).toBe(false)
    const papaList = (await get('/auth/devices', bearer(papa.token))).json<
      { id: string }[]
    >()
    expect(papaList.map((device) => device.id)).toEqual([papa.device.id])
    expect((await get('/auth/devices', {})).statusCode).toBe(401)
  })

  it('revokes a key from the browser or from the device itself', async () => {
    const louve = await newDevice('louve@example.com')
    const papa = await newDevice('papa@example.com')
    const revoke = (id: string, headers: Record<string, string>) =>
      harness.app.inject({
        method: 'DELETE',
        url: `/api/v1/auth/devices/${id}`,
        headers,
      })
    // Another account's device is not found, and stays valid.
    expect((await revoke(papa.device.id, bearer(louve.token))).statusCode).toBe(
      404,
    )
    expect((await get('/me', bearer(papa.token))).statusCode).toBe(200)
    expect((await revoke('not-a-uuid', bearer(louve.token))).statusCode).toBe(
      400,
    )
    expect((await revoke(louve.device.id, {})).statusCode).toBe(403)
    expect((await revoke(louve.device.id, { origin })).statusCode).toBe(401)

    expect(
      (await revoke(louve.device.id, bearer(louve.token))).statusCode,
    ).toBe(204)
    expect((await get('/me', bearer(louve.token))).statusCode).toBe(401)
    expect((await revoke(louve.device.id, bearer(papa.token))).statusCode).toBe(
      404,
    )

    // The browser session of an account revokes its devices too.
    const second = await newDevice('papa@example.com')
    const login = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      remoteAddress: nextAddress(),
      headers: { origin },
      payload: { email: 'papa@example.com', password },
    })
    const cookie = String(login.headers['set-cookie']).split(';')[0]!
    const fromBrowser = (await get('/auth/devices', { cookie })).json<
      { id: string; current: boolean }[]
    >()
    expect(fromBrowser.every((device) => !device.current)).toBe(true)
    expect(
      (await revoke(second.device.id, { cookie, origin })).statusCode,
    ).toBe(204)
    expect((await get('/me', bearer(second.token))).statusCode).toBe(401)
    expect(
      (await get('/auth/devices', { cookie })).json<{ id: string }[]>(),
    ).not.toContainEqual(expect.objectContaining({ id: second.device.id }))
  })

  it('rotates in two steps so that a lost reply keeps the device signed in', async () => {
    const { token, device } = await newDevice('louve@example.com')
    const rotate = (headers: Record<string, string>) =>
      harness.app.inject({
        method: 'POST',
        url: '/api/v1/auth/devices/current/token',
        headers,
      })
    const rotated = await rotate(bearer(token))
    expect(rotated.statusCode).toBe(200)
    const lost = rotated.json<{ token: string; device: { id: string } }>()
    expect(lost.device.id).toBe(device.id)
    expect(lost.token).not.toBe(token)
    // The reply was lost: the old key still works and rotates again.
    expect((await get('/me', bearer(token))).statusCode).toBe(200)
    const next = (await rotate(bearer(token))).json<{ token: string }>()
    expect((await get('/me', bearer(lost.token))).statusCode).toBe(401)
    // The first use of the new key retires the old one.
    expect((await get('/me', bearer(next.token))).statusCode).toBe(200)
    expect((await get('/me', bearer(token))).statusCode).toBe(401)
    expect((await get('/me', bearer(next.token))).statusCode).toBe(200)

    const { cookie } = await harness.signIn('CHILD')
    expect((await rotate({ cookie, origin })).statusCode).toBe(403)
    expect((await rotate({ origin })).statusCode).toBe(401)
    await harness.app.inject({
      method: 'DELETE',
      url: `/api/v1/auth/devices/${device.id}`,
      headers: bearer(next.token),
    })
    expect((await rotate(bearer(next.token))).statusCode).toBe(401)
  })

  it('accepts concurrent first uses of the new key', async () => {
    const { token } = await newDevice('louve@example.com')
    const rotated = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/devices/current/token',
      headers: bearer(token),
    })
    const next = rotated.json<{ token: string }>().token
    const replies = await Promise.all([
      get('/me', bearer(next)),
      get('/me/progress', bearer(next)),
      get('/auth/devices', bearer(next)),
    ])
    expect(replies.map((reply) => reply.statusCode)).toEqual([200, 200, 200])
    expect((await get('/me', bearer(token))).statusCode).toBe(401)
  })

  it('keeps the pending key of a later rotation when the current key is used', async () => {
    const { token } = await newDevice('louve@example.com')
    const rotate = async (key: string) => {
      const reply = await harness.app.inject({
        method: 'POST',
        url: '/api/v1/auth/devices/current/token',
        headers: bearer(key),
      })
      expect(reply.statusCode).toBe(200)
      return reply.json<{ token: string }>().token
    }
    const b = await rotate(token)
    expect((await get('/me', bearer(b))).statusCode).toBe(200)
    const c = await rotate(b)
    expect((await get('/me', bearer(b))).statusCode).toBe(200)
    expect((await get('/me', bearer(c))).statusCode).toBe(200)
    expect((await get('/me', bearer(b))).statusCode).toBe(401)
  })

  it('refuses the rotation of a key replaced meanwhile', async () => {
    const { token, device } = await newDevice('louve@example.com')
    const { auth } = harness.database
    const hash = (value: string) =>
      createHash('sha256').update(value).digest('hex')
    const now = new Date()
    expect(
      await auth.rotateDevice(device.id, hash(token), hash('first'), now),
    ).toMatchObject({ id: device.id })
    expect(await auth.findDeviceProfile(hash('first'), now)).not.toBeNull()
    // A concurrent rotation still holding the old key loses.
    expect(
      await auth.rotateDevice(device.id, hash(token), hash('second'), now),
    ).toBeNull()
    expect(await auth.findDeviceProfile(hash('second'), now)).toBeNull()
  })

  it('refuses a key unused for 90 days and records use hourly', async () => {
    const { token, device } = await newDevice('louve@example.com')
    const hash = createHash('sha256').update(token).digest('hex')
    const { auth } = harness.database
    const created = new Date()
    const later = new Date(created.getTime() + 2 * 60 * 60 * 1000)
    expect(await auth.findDeviceProfile(hash, later)).toMatchObject({
      deviceId: device.id,
    })
    const userId = (await auth.findAccount({ email: 'louve@example.com' }))!.id
    const [listed] = (await auth.listDevices(userId, later)).filter(
      (entry) => entry.id === device.id,
    )
    expect(listed!.lastUsedAt).toEqual(later)
    const idle = new Date(later.getTime() + 90 * 24 * 60 * 60 * 1000)
    expect(await auth.findDeviceProfile(hash, idle)).toBeNull()
    // An idle key is no longer listed.
    expect(
      (await auth.listDevices(userId, idle)).some(
        (entry) => entry.id === device.id,
      ),
    ).toBe(false)
  })

  it('frees the places of revoked and idle keys and deletes them', async () => {
    const email = 'idle@example.com'
    const { auth } = harness.database
    const account = await createAccount(email, 'PARENT')
    const keys = []
    for (let index = 0; index < maxDevicesPerAccount; index++)
      keys.push(await newDevice(email, `Device ${index}`))
    const now = new Date()
    const idle = new Date(now.getTime() + 91 * 24 * 60 * 60 * 1000)
    const add = (hash: string, at: Date) =>
      auth.createDevice(account.id, 'New', hash, at, maxDevicesPerAccount)
    expect(await add('f'.repeat(64), now)).toBeNull()
    await auth.revokeDevice(account.id, keys[0]!.device.id, now)
    const sqlite = new DatabaseSync(join(harness.folder, 'test.db'))
    const rows = () =>
      (
        sqlite
          .prepare('SELECT count(*) AS n FROM "DeviceToken" WHERE userId = ?')
          .get(account.id) as { n: number }
      ).n
    try {
      expect(rows()).toBe(maxDevicesPerAccount)
      expect(await add('e'.repeat(64), now)).not.toBeNull()
      // The revoked row is gone; once idle, all the others go too.
      expect(rows()).toBe(maxDevicesPerAccount)
      expect(await add('d'.repeat(64), idle)).not.toBeNull()
      expect(rows()).toBe(1)
    } finally {
      sqlite.close()
    }
  })

  it('stores and logs only hashes of the keys', async () => {
    const { token } = await newDevice('louve@example.com')
    await get('/me', bearer(token))
    await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/devices/current/token',
      headers: bearer(token),
    })
    const filename = join(harness.folder, 'test.db')
    const sqlite = new DatabaseSync(filename)
    try {
      const rows = sqlite
        .prepare('SELECT tokenHash FROM "DeviceToken"')
        .all() as { tokenHash: string }[]
      expect(rows.length).toBeGreaterThan(0)
      for (const row of rows) expect(row.tokenHash).toMatch(/^[a-f0-9]{64}$/)
      expect(rows.map((row) => row.tokenHash)).not.toContain(token)
      sqlite.exec('PRAGMA wal_checkpoint(FULL)')
    } finally {
      sqlite.close()
    }
    for (const file of [filename, filename + '-wal'])
      expect(
        (await readFile(file).catch(() => Buffer.alloc(0))).includes(token),
      ).toBe(false)
    expect(logs.length).toBeGreaterThan(0)
    expect(logs.join('\n')).not.toContain(token)
  })
})
