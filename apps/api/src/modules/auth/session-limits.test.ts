import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { createHarness, origin } from '../../test/harness'
import { hashPassword } from './password'

const secureOrigin = 'https://atelier.example'
const email = 'limits@example.com'
const password = 'limits-test-password'
let harness: Awaited<ReturnType<typeof createHarness>>
let beforeLookup: (() => Promise<void>) | undefined

function login(
  remoteAddress: string,
  supplied = password,
  source: string = origin,
) {
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress,
    headers: { origin: source },
    payload: { email, password: supplied },
  })
}

beforeAll(async () => {
  harness = await createHarness(
    (database) => ({
      repository: {
        ...database.auth,
        findAccount: (async (address) => {
          await beforeLookup?.()
          return database.auth.findAccount(address)
        }) as typeof database.auth.findAccount,
      },
    }),
    [origin, secureOrigin],
  )
  await harness.database.auth.createAccount({
    email,
    displayName: 'Limits',
    role: 'LEARNER',
    passwordHash: await hashPassword(password),
  })
}, 60_000)

afterAll(() => harness?.close())
afterEach(() => {
  beforeLookup = undefined
  vi.useRealTimers()
})

describe('session cookies', () => {
  it('marks the cookie Secure only for HTTPS origins', async () => {
    const plain = await login('10.0.1.1')
    expect(plain.statusCode).toBe(200)
    expect(plain.headers['set-cookie']).toMatch(
      /^promethee_session=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=43200$/,
    )
    const secure = await login('10.0.1.1', password, secureOrigin)
    expect(secure.headers['set-cookie']).toMatch(/; Max-Age=43200; Secure$/)
  })

  it('revokes the previous session when signing in again', async () => {
    const cookieOf = (response: { headers: Record<string, unknown> }) =>
      String(response.headers['set-cookie']).split(';')[0]!
    const first = cookieOf(await login('10.0.1.2'))
    const second = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      remoteAddress: '10.0.1.2',
      headers: { origin, cookie: first },
      payload: { email, password },
    })
    expect(second.statusCode).toBe(200)
    const me = (cookie: string) =>
      harness.app.inject({ url: '/api/v1/me', headers: { cookie } })
    expect((await me(first)).statusCode).toBe(401)
    expect((await me(cookieOf(second))).statusCode).toBe(200)
  })

  it('clears the cookie on logout even without a session', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { origin: secureOrigin },
    })
    expect(response.statusCode).toBe(204)
    expect(response.headers['set-cookie']).toBe(
      'promethee_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure',
    )
  })

  it('rejects state-changing requests without an Origin header', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email, password },
    })
    expect(response.statusCode).toBe(403)
    expect(response.json()).toEqual({ error: { code: 'FORBIDDEN' } })
  })

  it.each([
    ['GET', '/api/v1/users', undefined],
    ['POST', '/api/v1/me/photo', { image: null }],
  ] as const)('requires a session for %s %s', async (method, url, payload) => {
    const response = await harness.app.inject({
      method,
      url,
      headers: { origin },
      payload,
    })
    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ error: { code: 'UNAUTHENTICATED' } })
  })
})

describe('login throttling', () => {
  it('forgets failed attempts once the window has elapsed', async () => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-03-01T10:00:00Z'),
    })
    const address = '10.0.2.1'
    for (let attempt = 0; attempt < 10; attempt++)
      expect((await login(address, 'wrong password')).statusCode).toBe(401)
    vi.setSystemTime(new Date('2026-03-01T10:05:00Z'))
    const blocked = await login(address)
    expect(blocked.statusCode).toBe(429)
    expect(blocked.json()).toEqual({ error: { code: 'TOO_MANY_ATTEMPTS' } })
    expect(blocked.headers['retry-after']).toBe('600')
    expect((await login('10.0.2.2')).statusCode).toBe(200)

    vi.setSystemTime(new Date('2026-03-01T10:15:00Z'))
    expect((await login(address)).statusCode).toBe(200)
  })

  it('limits concurrent password checks', async () => {
    let release!: () => void
    const released = new Promise<void>((resolve) => (release = resolve))
    let waiting = 0
    let bothWaiting!: () => void
    const ready = new Promise<void>((resolve) => (bothWaiting = resolve))
    beforeLookup = async () => {
      if (++waiting === 2) bothWaiting()
      await released
    }
    const pending = [login('10.0.3.1'), login('10.0.3.2', 'wrong password')]
    await ready
    const busy = await login('10.0.3.3')
    expect(busy.statusCode).toBe(429)
    expect(busy.headers['retry-after']).toBe('5')
    release()
    expect((await Promise.all(pending)).map((r) => r.statusCode)).toEqual([
      200, 401,
    ])
    expect((await login('10.0.3.3')).statusCode).toBe(200)
  })
})
