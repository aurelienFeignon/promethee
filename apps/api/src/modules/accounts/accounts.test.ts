import { createHash } from 'node:crypto'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import type { Child, Invitation, Profile } from '@promethee/contracts'
import { createHarness, origin, testHousehold } from '../../test/harness'
import { hashPassword } from '../auth/password'

const password = 'accounts-test-password'
let harness: Awaited<ReturnType<typeof createHarness>>
/** Children read as gone, as when deleted between the check and the read. */
const gone = new Set<string>()
let address = 0
let passwordHash: string

/** Each request comes from its own address, under its own limits. */
const nextAddress = () =>
  `10.20.${Math.floor(++address / 250)}.${address % 250}`

beforeAll(async () => {
  harness = await createHarness((database) => ({
    curriculum: database.curriculum,
    accounts: {
      ...database.accounts,
      getChild: ((childId: string) =>
        gone.has(childId)
          ? Promise.resolve(null)
          : database.accounts.getChild(
              childId,
            )) as typeof database.accounts.getChild,
    },
  }))
  passwordHash = await hashPassword(password)
})

afterAll(() => harness?.close())
afterEach(() => vi.useRealTimers())

function send(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  {
    cookie,
    payload,
    remoteAddress = nextAddress(),
    headers = {},
  }: {
    cookie?: string
    payload?: object
    remoteAddress?: string
    headers?: Record<string, string>
  } = {},
) {
  return harness.app.inject({
    method,
    url: '/api/v1' + url,
    remoteAddress,
    headers: { origin, ...(cookie && { cookie }), ...headers },
    ...(payload && { payload }),
  })
}

const cookieOf = (response: { headers: Record<string, unknown> }) =>
  String(response.headers['set-cookie']).split(';')[0]!

/** An approved adult with a password, signed in by the browser. */
async function adult(email: string, operator = false) {
  const account = await harness.database.auth.createAccount({
    email,
    displayName: email.split('@')[0]!,
    role: 'PARENT',
    passwordHash,
    isOperator: operator,
    householdId: testHousehold,
  })
  const login = await send('POST', '/auth/login', {
    payload: { email, password },
  })
  expect(login.statusCode).toBe(200)
  return { ...account, cookie: cookieOf(login) }
}

let children = 0
/** A child signed up on the site, waiting to be claimed. */
async function signUpChild(age = 10) {
  const username = `kid-${++children}`
  const response = await send('POST', '/auth/signup', {
    payload: {
      role: 'CHILD',
      username,
      displayName: `Kid ${children}`,
      password,
      birth: { year: new Date().getUTCFullYear() - age, month: 1 },
    },
  })
  expect(response.statusCode).toBe(201)
  return {
    ...response.json<Profile>(),
    cookie: cookieOf(response),
  }
}

async function invitation(cookie: string) {
  const response = await send('POST', '/me/invitation', { cookie })
  expect(response.statusCode).toBe(200)
  return response.json<Invitation>()
}

async function claim(cookie: string, code: string) {
  return send('POST', '/guardianship/claims', { cookie, payload: { code } })
}

/** A child claimed by `guardian`, with no privilege yet. */
async function claimedChild(guardian: { cookie: string }) {
  const child = await signUpChild()
  const { code } = await invitation(child.cookie)
  expect((await claim(guardian.cookie, code)).statusCode).toBe(200)
  return child
}

async function reconfirm(cookie: string) {
  return send('POST', '/auth/reconfirm', { cookie, payload: { password } })
}

function change(
  cookie: string,
  childId: string,
  payload: { grant?: { code: string; mode: string }[]; revoke?: string[] },
) {
  return send('PATCH', `/children/${childId}/privileges`, { cookie, payload })
}

const autonomous = (...codes: string[]) =>
  codes.map((code) => ({ code, mode: 'AUTONOMOUS' }))

describe('sign-up', () => {
  it('records an adult request alike for a free or a taken email, without session', async () => {
    const response = await send('POST', '/auth/signup', {
      payload: {
        role: 'PARENT',
        email: 'New.Parent@Example.com',
        displayName: 'Nouveau',
        password,
      },
    })
    expect(response.statusCode).toBe(202)
    expect(response.json()).toEqual({ status: 'PENDING_APPROVAL' })
    expect(response.headers['set-cookie']).toBeUndefined()
    // The same address again: the same answer, and nothing created.
    const again = await send('POST', '/auth/signup', {
      payload: {
        role: 'PARENT',
        email: 'new.parent@example.com',
        displayName: 'Autre',
        password: 'another long password',
      },
    })
    expect(again.statusCode).toBe(202)
    expect(again.json()).toEqual(response.json())
    expect(again.headers['set-cookie']).toBeUndefined()
    const pending = (
      await harness.database.accounts.listPendingAdults()
    ).filter(({ email }) => email === 'new.parent@example.com')
    expect(pending).toEqual([
      expect.objectContaining({ displayName: 'Nouveau' }),
    ])
    // Signed in, the adult sees its waiting page only.
    const login = await send('POST', '/auth/login', {
      payload: { email: 'new.parent@example.com', password },
    })
    expect(login.json()).toMatchObject({
      role: 'PARENT',
      status: 'PENDING_APPROVAL',
      operator: false,
      privileges: [],
    })
    const cookie = cookieOf(login)
    expect((await send('GET', '/paths', { cookie })).json()).toEqual({
      error: { code: 'ACCOUNT_PENDING' },
    })
    // A pending adult has no invitation code of its own.
    expect((await send('POST', '/me/invitation', { cookie })).statusCode).toBe(
      403,
    )
  })

  it('reports a taken child identifier', async () => {
    const child = await signUpChild()
    const taken = await send('POST', '/auth/signup', {
      payload: {
        role: 'CHILD',
        username: child.username,
        displayName: 'Autre',
        password,
        birth: { year: new Date().getUTCFullYear() - 9, month: 1 },
      },
    })
    expect(taken.statusCode).toBe(409)
    expect(taken.json()).toEqual({ error: { code: 'IDENTIFIER_TAKEN' } })
  })

  it('keeps the CSRF origin check and the per-address limit', async () => {
    const payload = {
      role: 'PARENT',
      email: 'limit@example.com',
      displayName: 'Limite',
      password,
    }
    expect(
      (
        await send('POST', '/auth/signup', {
          payload,
          headers: { origin: 'https://elsewhere.example' },
        })
      ).statusCode,
    ).toBe(403)
    const remoteAddress = nextAddress()
    // Repeated requests for one address count too.
    for (let index = 0; index < 10; index++)
      expect(
        (await send('POST', '/auth/signup', { payload, remoteAddress }))
          .statusCode,
      ).toBe(202)
    const blocked = await send('POST', '/auth/signup', {
      payload,
      remoteAddress,
    })
    expect(blocked.statusCode).toBe(429)
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('opens a child without email, inert, who signs in by its identifier', async () => {
    const child = await signUpChild()
    expect(child).toMatchObject({
      role: 'CHILD',
      status: 'PENDING_CLAIM',
      age: 10,
      privileges: [],
    })
    expect(
      (await send('GET', '/me/photo', { cookie: child.cookie })).json(),
    ).toEqual({ error: { code: 'ACCOUNT_PENDING' } })
    const login = await send('POST', '/auth/login', {
      payload: { username: child.username, password },
    })
    expect(login.json()).toMatchObject({ id: child.id })
    // Both identifiers at once are refused.
    expect(
      (
        await send('POST', '/auth/login', {
          payload: { username: child.username, email: 'a@b.c', password },
        })
      ).statusCode,
    ).toBe(400)
    for (const age of [2, 18])
      expect(
        (
          await send('POST', '/auth/signup', {
            payload: {
              role: 'CHILD',
              username: `out-of-range-${age}`,
              displayName: 'Hors tranche',
              password,
              birth: { year: new Date().getUTCFullYear() - age, month: 1 },
            },
          })
        ).statusCode,
      ).toBe(400)
  })
})

describe('approval by the operator', () => {
  it('approves or refuses a pending adult', async () => {
    const operator = await adult('operator-approval@example.com', true)
    /** A pending adult signed up, then signed in on its waiting page. */
    const signUp = async (email: string) => {
      const request = await send('POST', '/auth/signup', {
        payload: { role: 'PARENT', email, displayName: email, password },
      })
      expect(request.statusCode).toBe(202)
      return send('POST', '/auth/login', { payload: { email, password } })
    }
    const waiting = await signUp('waiting@example.com')
    const refused = await signUp('refused@example.com')
    const listed = await send('GET', '/accounts/pending', {
      cookie: operator.cookie,
    })
    expect(listed.json()).toEqual(
      expect.arrayContaining([
        {
          id: waiting.json().id,
          displayName: 'waiting@example.com',
          email: 'waiting@example.com',
          createdAt: expect.any(String),
        },
      ]),
    )
    const approve = (id: string) =>
      send('POST', `/accounts/${id}/approval`, { cookie: operator.cookie })
    expect((await approve(waiting.json().id)).statusCode).toBe(204)
    expect((await approve(waiting.json().id)).statusCode).toBe(404)
    expect(
      (await send('GET', '/me', { cookie: cookieOf(waiting) })).json(),
    ).toMatchObject({
      status: 'ACTIVE',
      privileges: expect.arrayContaining(['courses.read']),
    })
    const refuse = (id: string) =>
      send('DELETE', `/accounts/${id}`, { cookie: operator.cookie })
    expect((await refuse(refused.json().id)).statusCode).toBe(204)
    expect((await refuse(refused.json().id)).statusCode).toBe(404)
    // An approved adult is never deleted by a refusal.
    expect((await refuse(waiting.json().id)).statusCode).toBe(404)
    expect(
      (await send('GET', '/me', { cookie: cookieOf(refused) })).statusCode,
    ).toBe(401)
  })
})

describe('claim', () => {
  it('links the child with a single-use code of 8 characters, without privileges', async () => {
    const guardian = await adult('claim@example.com')
    const child = await signUpChild()
    const first = await invitation(child.cookie)
    expect(first.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    expect(first.code).not.toMatch(/[01ILOUV]/)
    const days = (Date.parse(first.expiresAt) - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(6.99)
    expect(days).toBeLessThanOrEqual(7)
    // A new code ends the previous one.
    const second = await invitation(child.cookie)
    expect((await claim(guardian.cookie, first.code)).json()).toEqual({
      error: { code: 'INVALID_INVITATION' },
    })
    const claimed = await claim(
      guardian.cookie,
      ` ${second.code.toLowerCase()} `,
    )
    expect(claimed.statusCode).toBe(200)
    expect(claimed.json<Child>()).toMatchObject({
      id: child.id,
      age: 10,
      guardians: [{ id: guardian.id }],
      privileges: [],
      blocks: [],
    })
    expect((await claim(guardian.cookie, second.code)).statusCode).toBe(400)
    // Claimed, the child is no longer pending but still holds nothing.
    expect(
      (await send('GET', '/me', { cookie: child.cookie })).json(),
    ).toMatchObject({ status: 'ACTIVE', privileges: [] })
    expect(
      (await send('GET', '/paths', { cookie: child.cookie })).json(),
    ).toEqual({
      error: {
        code: 'PRIVILEGE_REQUIRED',
        params: { privilege: 'courses.read' },
      },
    })
    expect(
      (await send('POST', '/me/invitation', { cookie: child.cookie }))
        .statusCode,
    ).toBe(403)
    expect(
      (await send('GET', '/children', { cookie: guardian.cookie })).json(),
    ).toEqual([expect.objectContaining({ id: child.id })])
  })

  it('refuses a code after 7 days', async () => {
    const guardian = await adult('late@example.com')
    const child = await signUpChild()
    // A code opened 7 days ago, in the child's current session.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() - 7 * 86_400_000 - 1000)
    const { code } = await invitation(child.cookie)
    vi.useRealTimers()
    expect((await claim(guardian.cookie, code)).statusCode).toBe(400)
  })

  it('keeps the codes of every child after wrong ones', async () => {
    const guardian = await adult('wrong@example.com')
    const first = await signUpChild()
    const second = await signUpChild()
    const codes = [
      await invitation(first.cookie),
      await invitation(second.cookie),
    ]
    // Another adult types wrong codes: they name no invitation.
    const stranger = await adult('wrong-other@example.com')
    for (let index = 0; index < 6; index++)
      expect((await claim(stranger.cookie, 'nope')).statusCode).toBe(400)
    for (const { code } of codes)
      expect((await claim(guardian.cookie, code)).statusCode).toBe(200)
  })

  it('limits the codes typed by an adult', async () => {
    const guardian = await adult('typing@example.com')
    const remoteAddress = nextAddress()
    for (let index = 0; index < 10; index++)
      await send('POST', '/guardianship/claims', {
        cookie: guardian.cookie,
        payload: { code: 'AAAA-AAAA' },
        remoteAddress: nextAddress(),
      })
    const blocked = await send('POST', '/guardianship/claims', {
      cookie: guardian.cookie,
      payload: { code: 'AAAA-AAAA' },
      remoteAddress,
    })
    expect(blocked.statusCode).toBe(429)
    // Another adult from the same address is not blocked by it.
    const other = await adult('typing-other@example.com')
    expect(
      (
        await send('POST', '/guardianship/claims', {
          cookie: other.cookie,
          payload: { code: 'AAAA-AAAA' },
          remoteAddress,
        })
      ).statusCode,
    ).toBe(400)
  })

  it('confirms or corrects the birth month of the child', async () => {
    const guardian = await adult('birth@example.com')
    const stranger = await adult('birth-stranger@example.com')
    const child = await claimedChild(guardian)
    const year = new Date().getUTCFullYear()
    const put = (cookie: string, birth: object) =>
      send('PUT', `/children/${child.id}/birth`, { cookie, payload: birth })
    expect(
      (await put(guardian.cookie, { year: year - 12, month: 1 })).json(),
    ).toMatchObject({ age: 12 })
    expect(
      (await put(guardian.cookie, { year: year - 1, month: 1 })).statusCode,
    ).toBe(400)
    expect(
      (await put(stranger.cookie, { year: year - 12, month: 1 })).statusCode,
    ).toBe(403)
    expect(
      (await put(guardian.cookie, { year: year - 12, month: 1 })).body,
    ).not.toMatch(/birthYear|birthMonth/)
  })
})

describe('privileges', () => {
  it('grants after a reconfirmation of 10 minutes and revokes at the next request', async () => {
    const guardian = await adult('grants@example.com')
    const child = await claimedChild(guardian)
    const grant = () =>
      change(guardian.cookie, child.id, {
        grant: autonomous('courses.read', 'progress.write'),
      })
    expect((await grant()).json()).toEqual({
      error: { code: 'REAUTH_REQUIRED' },
    })
    expect(
      (
        await send('POST', '/auth/reconfirm', {
          cookie: guardian.cookie,
          payload: { password: 'incorrect password' },
        })
      ).statusCode,
    ).toBe(401)
    const confirmed = await reconfirm(guardian.cookie)
    const until = Date.parse(confirmed.json().until) - Date.now()
    expect(until).toBeGreaterThan(9.9 * 60_000)
    expect(until).toBeLessThanOrEqual(10 * 60_000)
    const granted = await grant()
    expect(granted.statusCode).toBe(200)
    expect(granted.json<Child>().privileges).toEqual([
      expect.objectContaining({
        code: 'courses.read',
        mode: 'AUTONOMOUS',
        grantedBy: 'grants',
      }),
      expect.objectContaining({ code: 'progress.write' }),
    ])
    expect(
      (await send('GET', '/paths', { cookie: child.cookie })).statusCode,
    ).toBe(200)
    expect(
      (await send('GET', '/me', { cookie: child.cookie })).json().privileges,
    ).toEqual(['courses.read', 'progress.write'])
    // Revoking never waits for a reconfirmation, and closes the codes
    // that need the one revoked.
    const revoked = await change(guardian.cookie, child.id, {
      revoke: ['courses.read'],
    })
    expect(revoked.json<Child>().privileges).toEqual([])
    expect(
      (await send('GET', '/paths', { cookie: child.cookie })).statusCode,
    ).toBe(403)
    // The reconfirmation ends after 10 minutes.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 10 * 60_000 + 1000)
    expect((await grant()).json()).toEqual({
      error: { code: 'REAUTH_REQUIRED' },
    })
    // A new confirmation forgets those that ended.
    expect((await reconfirm(guardian.cookie)).statusCode).toBe(200)
    expect((await grant()).statusCode).toBe(200)
  })

  it('shows the same journal to the child and to its guardian', async () => {
    const guardian = await adult('journal@example.com')
    const child = await claimedChild(guardian)
    await reconfirm(guardian.cookie)
    await change(guardian.cookie, child.id, {
      grant: autonomous('library.read'),
    })
    await change(guardian.cookie, child.id, { revoke: ['library.read'] })
    // A refused use is journaled once an hour.
    await send('GET', '/paths', { cookie: child.cookie })
    await send('GET', '/paths', { cookie: child.cookie })
    const parentView = await send('GET', `/children/${child.id}/journal`, {
      cookie: guardian.cookie,
    })
    const childView = await send('GET', '/me/journal', {
      cookie: child.cookie,
    })
    expect(childView.json()).toEqual(parentView.json())
    expect(
      parentView
        .json<{
          entries: { type: string; code: string; actor: string | null }[]
        }>()
        .entries.map(({ type, code, actor }) => ({ type, code, actor })),
    ).toEqual([
      { type: 'USED_DENIED', code: 'courses.read', actor: null },
      { type: 'REVOKED', code: 'library.read', actor: 'journal' },
      { type: 'GRANTED', code: 'library.read', actor: 'journal' },
    ])
    expect(parentView.json().hasMore).toBe(false)
    expect(
      (await send('GET', '/me/oversight', { cookie: child.cookie })).json(),
    ).toEqual({ guardians: [{ displayName: 'journal' }], privileges: [] })
    // The pages of an adult are not the child's.
    expect(
      (await send('GET', '/me/journal', { cookie: guardian.cookie }))
        .statusCode,
    ).toBe(403)
    expect(
      (await send('GET', '/me/oversight', { cookie: guardian.cookie }))
        .statusCode,
    ).toBe(403)
    // Deleted meanwhile: neither the child nor its guardian reads it.
    gone.add(child.id)
    try {
      expect(
        (await send('GET', '/me/oversight', { cookie: child.cookie }))
          .statusCode,
      ).toBe(403)
      expect(
        (
          await send('PUT', `/children/${child.id}/birth`, {
            cookie: guardian.cookie,
            payload: { year: new Date().getUTCFullYear() - 9, month: 3 },
          })
        ).json(),
      ).toEqual({ error: { code: 'NOT_FOUND' } })
    } finally {
      gone.delete(child.id)
    }
  })

  it('refuses a missing requirement, the assistant, WITH_ADULT and a stranger', async () => {
    const guardian = await adult('rules@example.com')
    const stranger = await adult('rules-stranger@example.com')
    const child = await claimedChild(guardian)
    await reconfirm(guardian.cookie)
    await reconfirm(stranger.cookie)
    expect(
      (
        await change(guardian.cookie, child.id, {
          grant: autonomous('progress.write'),
        })
      ).json(),
    ).toEqual({
      error: {
        code: 'INVALID_REQUEST',
        params: { privilege: 'courses.read' },
      },
    })
    expect(
      (
        await change(guardian.cookie, child.id, {
          grant: autonomous('ai.chat'),
        })
      ).json(),
    ).toEqual({
      error: { code: 'FEATURE_UNAVAILABLE', params: { privilege: 'ai.chat' } },
    })
    expect(
      (
        await change(guardian.cookie, child.id, {
          grant: [{ code: 'inventory.read', mode: 'WITH_ADULT' }],
        })
      ).statusCode,
    ).toBe(409)
    for (const payload of [
      { grant: autonomous('courses.read', 'courses.read') },
      { grant: autonomous('courses.read'), revoke: ['courses.read'] },
      { grant: autonomous('unknown.code') },
    ])
      expect(
        (await change(guardian.cookie, child.id, payload)).statusCode,
      ).toBe(400)
    expect(
      (
        await change(stranger.cookie, child.id, {
          grant: autonomous('courses.read'),
        })
      ).statusCode,
    ).toBe(403)
    for (const [method, url] of [
      ['DELETE', `/children/${child.id}/privileges/courses.read/block`],
      ['DELETE', `/children/${child.id}/devices/${child.id}`],
      ['PUT', `/children/${child.id}/birth`],
    ] as const)
      expect(
        (
          await send(method, url, {
            cookie: stranger.cookie,
            ...(method === 'PUT' && {
              payload: { year: new Date().getUTCFullYear() - 9, month: 1 },
            }),
          })
        ).statusCode,
      ).toBe(403)
    for (const url of [
      `/children/${child.id}/journal`,
      `/children/${child.id}/devices`,
    ])
      expect(
        (await send('GET', url, { cookie: stranger.cookie })).statusCode,
      ).toBe(403)
  })

  it('lets the second guardian grant, unless the other one revoked', async () => {
    const first = await adult('first-guardian@example.com')
    const second = await adult('second-guardian@example.com')
    const third = await adult('third-guardian@example.com')
    const child = await claimedChild(first)
    const invite = (cookie: string) =>
      send('POST', `/children/${child.id}/invitations`, { cookie })
    const code = (await invite(first.cookie)).json<Invitation>().code
    // The inviter cannot claim its own code.
    expect((await claim(first.cookie, code)).statusCode).toBe(400)
    // A code opened before the second parent joined finds the limit once
    // the second parent has joined.
    await harness.database.accounts.openGuardianInvitation(
      child.id,
      third.id,
      createHash('sha256').update('invitation:HAT2CAKE').digest('hex'),
      new Date(Date.now() + 60_000),
    )
    const joined = await claim(second.cookie, code)
    expect(joined.json<Child>().guardians.map(({ id }) => id)).toEqual([
      first.id,
      second.id,
    ])
    expect((await invite(second.cookie)).json()).toEqual({
      error: { code: 'GUARDIAN_LIMIT' },
    })
    expect((await invite(third.cookie)).statusCode).toBe(403)
    expect((await claim(third.cookie, 'HAT2-CAKE')).json()).toEqual({
      error: { code: 'GUARDIAN_LIMIT' },
    })

    await reconfirm(first.cookie)
    await reconfirm(second.cookie)
    await change(first.cookie, child.id, {
      grant: autonomous('inventory.read'),
    })
    const revoked = await change(first.cookie, child.id, {
      revoke: ['inventory.read'],
    })
    expect(revoked.json<Child>().blocks).toEqual([
      { code: 'inventory.read', by: 'first-guardian', mine: true },
    ])
    const regrant = () =>
      change(second.cookie, child.id, { grant: autonomous('inventory.read') })
    expect((await regrant()).json()).toEqual({
      error: {
        code: 'PRIVILEGE_BLOCKED',
        params: { privilege: 'inventory.read' },
      },
    })
    const lift = (cookie: string) =>
      send('DELETE', `/children/${child.id}/privileges/inventory.read/block`, {
        cookie,
      })
    // Only the guardian who revoked lifts its revocation.
    expect((await lift(second.cookie)).statusCode).toBe(404)
    expect((await lift(first.cookie)).json<Child>().blocks).toEqual([])
    expect((await regrant()).json<Child>().privileges).toEqual([
      expect.objectContaining({
        code: 'inventory.read',
        grantedBy: 'second-guardian',
      }),
    ])
  })
})

describe('devices of a child', () => {
  it('issues a child key only with the password of a linked adult', async () => {
    const guardian = await adult('device-guardian@example.com')
    const stranger = await adult('device-stranger@example.com')
    const child = await claimedChild(guardian)
    const signIn = (guardianCredentials?: object, username = child.username) =>
      send('POST', '/auth/devices', {
        payload: {
          username,
          password,
          deviceName: 'Tablette',
          ...(guardianCredentials && { guardian: guardianCredentials }),
        },
      })
    expect((await signIn()).json()).toEqual({
      error: { code: 'GUARDIAN_REQUIRED' },
    })
    expect(
      (
        await signIn({
          email: 'device-guardian@example.com',
          password: 'incorrect password',
        })
      ).statusCode,
    ).toBe(401)
    expect(
      (await signIn({ email: 'device-stranger@example.com', password })).json(),
    ).toEqual({ error: { code: 'GUARDIAN_REQUIRED' } })
    const issued = await signIn({
      email: 'device-guardian@example.com',
      password,
    })
    expect(issued.statusCode).toBe(201)
    const { token, device } = issued.json<{
      token: string
      device: { id: string }
    }>()
    const bearer = { authorization: `Bearer ${token}` }

    // The guardian lists and revokes the child's devices; a stranger cannot.
    const listed = await send('GET', `/children/${child.id}/devices`, {
      cookie: guardian.cookie,
    })
    expect(listed.json()).toEqual([
      expect.objectContaining({ id: device.id, name: 'Tablette' }),
    ])
    expect(
      (
        await send('DELETE', `/children/${child.id}/devices/${stranger.id}`, {
          cookie: guardian.cookie,
        })
      ).statusCode,
    ).toBe(404)
    // The child signs its own device out, and only it.
    expect(
      (
        await send('DELETE', `/auth/devices/${stranger.id}`, {
          headers: bearer,
        })
      ).statusCode,
    ).toBe(403)
    expect(
      (await send('DELETE', `/auth/devices/${device.id}`, { headers: bearer }))
        .statusCode,
    ).toBe(204)
    const again = await signIn({
      email: 'device-guardian@example.com',
      password,
    })
    expect(
      (
        await send(
          'DELETE',
          `/children/${child.id}/devices/${again.json().device.id}`,
          { cookie: guardian.cookie },
        )
      ).statusCode,
    ).toBe(204)
    expect(
      (
        await send('GET', '/me', {
          headers: { authorization: `Bearer ${again.json().token}` },
        })
      ).statusCode,
    ).toBe(401)
    // An adult never sends a guardian; a pending account has no device.
    expect(
      (
        await send('POST', '/auth/devices', {
          payload: {
            email: 'device-guardian@example.com',
            password,
            deviceName: 'Pixel',
            guardian: { email: 'device-stranger@example.com', password },
          },
        })
      ).statusCode,
    ).toBe(400)
    const pending = await signUpChild()
    expect((await signIn(undefined, pending.username)).json()).toEqual({
      error: { code: 'ACCOUNT_PENDING' },
    })
  })
})

describe('directory and practical reviews', () => {
  it('shows the operator the household and an adult its own children', async () => {
    const operator = await adult('directory-operator@example.com', true)
    const guardian = await adult('directory-guardian@example.com')
    const child = await claimedChild(guardian)
    const ids = async (cookie: string) =>
      (await send('GET', '/users', { cookie }))
        .json<{ id: string }[]>()
        .map(({ id }) => id)
    expect(await ids(guardian.cookie)).toEqual(
      expect.arrayContaining([guardian.id, child.id]),
    )
    expect(await ids(guardian.cookie)).not.toContain(operator.id)
    expect(await ids(operator.cookie)).toEqual(
      expect.arrayContaining([operator.id, guardian.id, child.id]),
    )
    // A practical review needs a link to the child, or the operator.
    const review = (cookie: string) =>
      send('POST', `/skills/first-sketch/practical-reviews/${child.id}`, {
        cookie,
        payload: { observed: true },
      })
    const stranger = await adult('directory-stranger@example.com')
    expect((await review(stranger.cookie)).statusCode).toBe(403)
    // Linked: refused only because no lesson is published here.
    expect((await review(guardian.cookie)).statusCode).toBe(404)
    expect((await review(operator.cookie)).statusCode).toBe(404)
  })
})

describe('journal of a refusal', () => {
  it('still refuses when the journal cannot record it', async () => {
    const logs: string[] = []
    const local = await createHarness(
      (database) => ({
        curriculum: database.curriculum,
        accounts: {
          ...database.accounts,
          recordDenied: () => Promise.reject(new Error('SQLITE_BUSY')),
        },
      }),
      [origin],
      logs,
    )
    try {
      const child = await local.signIn('CHILD', { grants: [] })
      const response = await local.app.inject({
        url: '/api/v1/paths',
        headers: { cookie: child.cookie },
      })
      expect(response.statusCode).toBe(403)
      expect(logs.join('')).toMatch(/Denied use not journaled/)
    } finally {
      await local.close()
    }
  })
})
