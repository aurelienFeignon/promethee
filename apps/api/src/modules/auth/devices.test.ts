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
    (await auth.findAccount(email))!.id,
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

async function createAccount(email: string, role: 'ADMIN' | 'LEARNER') {
  return harness.database.auth.createAccount({
    email,
    displayName: role === 'ADMIN' ? 'Papa' : 'Louve',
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
  await createAccount('louve@example.com', 'LEARNER')
  await createAccount('papa@example.com', 'ADMIN')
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
      profile: { displayName: 'Louve', role: 'LEARNER' },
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
    await createAccount(email, 'LEARNER')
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

    const { cookie } = await harness.signIn('LEARNER')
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
    // The Authorization header replaces the cookie: a bad key is refused
    // even next to a valid session.
    for (const authorization of [
      'Bearer ' + 'f'.repeat(64),
      'Bearer ' + token.toUpperCase(),
      'Basic ' + token,
      token,
      '',
    ])
      expect((await get('/me', { authorization, cookie })).statusCode).toBe(401)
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

  it('rotates the key of the calling device', async () => {
    const { token, device } = await newDevice('louve@example.com')
    const rotate = (headers: Record<string, string>) =>
      harness.app.inject({
        method: 'POST',
        url: '/api/v1/auth/devices/current/token',
        headers,
      })
    const rotated = await rotate(bearer(token))
    expect(rotated.statusCode).toBe(200)
    const next = rotated.json<{ token: string; device: { id: string } }>()
    expect(next.device.id).toBe(device.id)
    expect(next.token).not.toBe(token)
    expect((await get('/me', bearer(token))).statusCode).toBe(401)
    expect((await get('/me', bearer(next.token))).statusCode).toBe(200)

    const { cookie } = await harness.signIn('LEARNER')
    expect((await rotate({ cookie, origin })).statusCode).toBe(403)
    expect((await rotate({ origin })).statusCode).toBe(401)
    await harness.app.inject({
      method: 'DELETE',
      url: `/api/v1/auth/devices/${device.id}`,
      headers: bearer(next.token),
    })
    expect((await rotate(bearer(next.token))).statusCode).toBe(401)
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
    const [listed] = (
      await auth.listDevices((await auth.findAccount('louve@example.com'))!.id)
    ).filter((entry) => entry.id === device.id)
    expect(listed!.lastUsedAt).toEqual(later)
    const idle = new Date(later.getTime() + 90 * 24 * 60 * 60 * 1000)
    expect(await auth.findDeviceProfile(hash, idle)).toBeNull()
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
