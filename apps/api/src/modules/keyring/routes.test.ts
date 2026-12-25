import { randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import type { ProviderCredential } from '@promethee/contracts'
import { createHarness, origin, testHousehold } from '../../test/harness'
import { toActor } from '../access/access'
import { hashPassword } from '../auth/password'
import { createSealer } from './sealing'
import { credentialServesChild } from './serving'
import type { KeyCheck, KeyVerifier } from './verifier'

/** Obviously fake keys: no real key is ever used in the tests. */
const fakeKey = (name: string) => `sk-ant-FAKE-${name}-${randomUUID()}`
const password = 'keyring-test-password'
const sealer = createSealer(randomBytes(32))
const verify = vi.fn<KeyVerifier>()
const logs: string[] = []
let harness: Awaited<ReturnType<typeof createHarness>>
let passwordHash: string
let address = 0
/** Credentials read as gone at replacement, as when deleted meanwhile. */
const vanishing = new Set<string>()
/** Every key sent in this file, looked for in the logs and the base. */
const sent: string[] = []

beforeAll(async () => {
  harness = await createHarness(
    (database) => ({
      keyring: {
        repository: {
          ...database.credentials,
          replace: ((id, ...rest) =>
            vanishing.has(id)
              ? Promise.resolve(null)
              : database.credentials.replace(
                  id,
                  ...rest,
                )) as typeof database.credentials.replace,
        },
        sealer,
        verify,
      },
    }),
    undefined,
    logs,
  )
  passwordHash = await hashPassword(password)
})
afterAll(() => harness?.close())
beforeEach(() => {
  verify.mockReset()
  verify.mockResolvedValue('valid')
})
afterEach(() => vi.useRealTimers())

function send(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  { cookie, payload }: { cookie?: string; payload?: object } = {},
) {
  return harness.app.inject({
    method,
    url: '/api/v1' + url,
    remoteAddress: `10.30.${Math.floor(++address / 250)}.${address % 250}`,
    headers: { origin, ...(cookie && { cookie }) },
    ...(payload && { payload }),
  })
}

/** An approved adult signed in by the browser, with its password. */
async function adult() {
  const email = `${randomUUID()}@example.com`
  const account = await harness.database.auth.createAccount({
    email,
    displayName: 'Parent',
    role: 'PARENT',
    passwordHash,
    householdId: testHousehold,
  })
  const login = await send('POST', '/auth/login', {
    payload: { email, password },
  })
  expect(login.statusCode).toBe(200)
  const cookie = String(login.headers['set-cookie']).split(';')[0]!
  return { ...account, cookie }
}

async function reconfirmed() {
  const parent = await adult()
  const response = await send('POST', '/auth/reconfirm', {
    cookie: parent.cookie,
    payload: { password },
  })
  expect(response.statusCode).toBe(200)
  return parent
}

function add(cookie: string, apiKey = fakeKey('add'), label = 'Atelier') {
  sent.push(apiKey)
  return send('POST', '/provider-credentials', {
    cookie,
    payload: { provider: 'ANTHROPIC', label, apiKey },
  })
}

const list = async (cookie: string) =>
  (await send('GET', '/provider-credentials', { cookie })).json<
    ProviderCredential[]
  >()

describe('keyring routes', () => {
  it('stores a key checked with the provider and never sends it back', async () => {
    const parent = await reconfirmed()
    const apiKey = fakeKey('stored')
    const response = await add(parent.cookie, apiKey, '  Atelier  ')
    expect(response.statusCode).toBe(201)
    const created = response.json<ProviderCredential>()
    expect(created).toEqual({
      id: expect.any(String),
      provider: 'ANTHROPIC',
      label: 'Atelier',
      createdAt: expect.any(String),
      verifiedAt: created.createdAt,
    })
    expect(verify).toHaveBeenCalledWith('ANTHROPIC', apiKey)
    expect(response.body).not.toContain(apiKey)
    expect(await list(parent.cookie)).toEqual([created])

    // Sealed for this credential, this owner and this provider.
    const stored = await harness.database.credentials.findForUse(created.id)
    expect(
      sealer.open(
        { id: created.id, ownerId: parent.id, provider: 'ANTHROPIC' },
        stored!,
      ),
    ).toBe(apiKey)
  })

  it('asks for the password again, for 10 minutes', async () => {
    const parent = await adult()
    const refused = await add(parent.cookie)
    expect(refused.statusCode).toBe(403)
    expect(refused.json()).toEqual({ error: { code: 'REAUTH_REQUIRED' } })
    expect(verify).not.toHaveBeenCalled()

    await send('POST', '/auth/reconfirm', {
      cookie: parent.cookie,
      payload: { password },
    })
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 })
    expect((await add(parent.cookie)).statusCode).toBe(403)
    expect(await list(parent.cookie)).toEqual([])
  })

  it.each([
    ['refused', 400, 'CREDENTIAL_REFUSED'],
    ['unavailable', 503, 'VERIFICATION_UNAVAILABLE'],
  ] as const)(
    'stores nothing when the provider answers %s',
    async (check: KeyCheck, status, code) => {
      const parent = await reconfirmed()
      verify.mockResolvedValue(check)
      const apiKey = fakeKey(check)
      const response = await add(parent.cookie, apiKey)
      expect(response.statusCode).toBe(status)
      expect(response.json()).toEqual({ error: { code } })
      expect(response.body).not.toContain(apiKey)
      expect(await list(parent.cookie)).toEqual([])
    },
  )

  it.each(['OPENAI', 'MISTRAL'])(
    'refuses %s until T11, without calling it',
    async (provider) => {
      const parent = await reconfirmed()
      const response = await send('POST', '/provider-credentials', {
        cookie: parent.cookie,
        payload: { provider, label: 'Plus tard', apiKey: fakeKey('later') },
      })
      expect(response.statusCode).toBe(409)
      expect(response.json()).toEqual({
        error: { code: 'FEATURE_UNAVAILABLE', params: { provider } },
      })
      expect(verify).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['an unknown provider', { provider: 'GEMINI' }],
    ['a short key', { apiKey: 'sk-ant-short' }],
    ['a key with a space', { apiKey: 'sk-ant-FAKE with-a-space-000000000' }],
    ['an empty label', { label: '   ' }],
    ['an extra field', { key: 'value' }],
  ])('refuses %s without echoing the key', async (_name, change) => {
    const parent = await reconfirmed()
    const apiKey = fakeKey('invalid')
    sent.push(apiKey)
    const response = await send('POST', '/provider-credentials', {
      cookie: parent.cookie,
      payload: { provider: 'ANTHROPIC', label: 'Atelier', apiKey, ...change },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: { code: 'INVALID_REQUEST' } })
    expect(response.body).not.toContain(apiKey)
    expect(verify).not.toHaveBeenCalled()
  })

  it('replaces the key and the label of its own credential', async () => {
    const parent = await reconfirmed()
    const created = (await add(parent.cookie)).json<ProviderCredential>()
    const apiKey = fakeKey('replaced')
    sent.push(apiKey)
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 })
    const response = await send('PUT', `/provider-credentials/${created.id}`, {
      cookie: parent.cookie,
      payload: { label: 'Nouvelle', apiKey },
    })
    expect(response.statusCode).toBe(200)
    const replaced = response.json<ProviderCredential>()
    expect(replaced).toMatchObject({
      id: created.id,
      label: 'Nouvelle',
      createdAt: created.createdAt,
    })
    expect(replaced.verifiedAt > created.verifiedAt).toBe(true)
    expect(response.body).not.toContain(apiKey)
    const stored = await harness.database.credentials.findForUse(created.id)
    expect(
      sealer.open(
        { id: created.id, ownerId: parent.id, provider: 'ANTHROPIC' },
        stored!,
      ),
    ).toBe(apiKey)

    // A refused key leaves the former one in place.
    verify.mockResolvedValue('refused')
    const refused = await send('PUT', `/provider-credentials/${created.id}`, {
      cookie: parent.cookie,
      payload: { label: 'Autre', apiKey: fakeKey('bad') },
    })
    expect(refused.json()).toEqual({ error: { code: 'CREDENTIAL_REFUSED' } })
    expect((await list(parent.cookie))[0]?.label).toBe('Nouvelle')
  })

  it('asks for the password again before a replacement', async () => {
    const parent = await reconfirmed()
    const created = (await add(parent.cookie)).json<ProviderCredential>()
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 })
    const response = await send('PUT', `/provider-credentials/${created.id}`, {
      cookie: parent.cookie,
      payload: { label: 'Plus tard', apiKey: fakeKey('late') },
    })
    expect(response.json()).toEqual({ error: { code: 'REAUTH_REQUIRED' } })
    expect(verify).toHaveBeenCalledTimes(1)
  })

  it('answers 404 to a replacement of a key deleted meanwhile', async () => {
    const parent = await reconfirmed()
    const created = (await add(parent.cookie)).json<ProviderCredential>()
    vanishing.add(created.id)
    const response = await send('PUT', `/provider-credentials/${created.id}`, {
      cookie: parent.cookie,
      payload: { label: 'Partie', apiKey: fakeKey('gone') },
    })
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })

  it('lets an adult reach its own keys only', async () => {
    const owner = await reconfirmed()
    const created = (await add(owner.cookie)).json<ProviderCredential>()
    const stranger = await reconfirmed()
    expect(await list(stranger.cookie)).toEqual([])
    const replace = await send('PUT', `/provider-credentials/${created.id}`, {
      cookie: stranger.cookie,
      payload: { label: 'Volée', apiKey: fakeKey('stolen') },
    })
    expect(replace.statusCode).toBe(404)
    const remove = await send('DELETE', `/provider-credentials/${created.id}`, {
      cookie: stranger.cookie,
    })
    expect(remove.statusCode).toBe(404)
    expect(verify).toHaveBeenCalledTimes(1)
    expect(await list(owner.cookie)).toHaveLength(1)
  })

  it('refuses every route to a child', async () => {
    const child = await harness.signIn('CHILD')
    for (const [method, url] of [
      ['GET', '/provider-credentials'],
      ['POST', '/provider-credentials'],
      ['PUT', `/provider-credentials/${randomUUID()}`],
      ['DELETE', `/provider-credentials/${randomUUID()}`],
    ] as const) {
      const response = await send(method, url, {
        cookie: child.cookie,
        payload: { provider: 'ANTHROPIC', label: 'x', apiKey: fakeKey('kid') },
      })
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ error: { code: 'FORBIDDEN' } })
    }
    expect(verify).not.toHaveBeenCalled()
  })

  it('deletes without a reconfirmation, then answers 404', async () => {
    // An adult whose session was never reconfirmed.
    const parent = await harness.signIn('PARENT', { operator: false })
    const id = randomUUID()
    await harness.database.credentials.create({
      id,
      ownerId: parent.id,
      provider: 'ANTHROPIC',
      label: 'Atelier',
      createdAt: new Date(),
      ...sealer.seal(
        { id, ownerId: parent.id, provider: 'ANTHROPIC' },
        fakeKey('deleted'),
      ),
    })
    const remove = () =>
      send('DELETE', `/provider-credentials/${id}`, { cookie: parent.cookie })
    expect((await remove()).statusCode).toBe(204)
    expect((await remove()).statusCode).toBe(404)
    expect(await list(parent.cookie)).toEqual([])
  })

  it('holds at most 5 keys per adult', async () => {
    const parent = await reconfirmed()
    for (let index = 0; index < 5; index++)
      expect((await add(parent.cookie)).statusCode).toBe(201)
    const response = await add(parent.cookie)
    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({
      error: { code: 'CREDENTIAL_LIMIT', params: { limit: 5 } },
    })
    expect(verify).toHaveBeenCalledTimes(5)
  })

  it('limits the checks with the provider per adult', async () => {
    const parent = await reconfirmed()
    verify.mockResolvedValue('refused')
    for (let index = 0; index < 5; index++)
      expect((await add(parent.cookie)).statusCode).toBe(400)
    const response = await add(parent.cookie)
    expect(response.statusCode).toBe(429)
    expect(response.headers['retry-after']).toBeDefined()
    expect(verify).toHaveBeenCalledTimes(5)
    // Another adult keeps its own attempts.
    verify.mockResolvedValue('valid')
    expect((await add((await reconfirmed()).cookie)).statusCode).toBe(201)
  })

  it('tells that the assistant may run on this server', async () => {
    const info = await send('GET', '/info')
    expect(info.json()).toMatchObject({ aiAvailable: true })
  })
})

describe('child served by a credential', () => {
  /** The child's account as `can()` reads it at each request. */
  const actorOf = async (username: string) =>
    toActor((await harness.database.auth.findAccount({ username }))!)

  it('holds while the key and its owner, a guardian, remain', async () => {
    const parent = await reconfirmed()
    const created = (await add(parent.cookie)).json<ProviderCredential>()
    const child = await harness.signIn('CHILD', { guardian: parent.id })
    const stranger = await harness.signIn('CHILD')
    const { credentials } = harness.database
    expect(
      await credentialServesChild(
        credentials,
        await actorOf(child.username),
        created.id,
      ),
    ).toBe(true)
    // Not a guardian of this child; an adult is not served either.
    expect(
      await credentialServesChild(
        credentials,
        await actorOf(stranger.username),
        created.id,
      ),
    ).toBe(false)
    expect(
      await credentialServesChild(
        credentials,
        await actorOf(parent.username),
        created.id,
      ),
    ).toBe(false)

    // Deleting the key cuts the child at once.
    await send('DELETE', `/provider-credentials/${created.id}`, {
      cookie: parent.cookie,
    })
    expect(
      await credentialServesChild(
        credentials,
        await actorOf(child.username),
        created.id,
      ),
    ).toBe(false)
  })

  it('stops with the account of its owner', async () => {
    const parent = await reconfirmed()
    const created = (await add(parent.cookie)).json<ProviderCredential>()
    const child = await harness.signIn('CHILD', { guardian: parent.id })
    const sqlite = new DatabaseSync(join(harness.folder, 'test.db'))
    try {
      sqlite.exec('PRAGMA foreign_keys = ON')
      sqlite.prepare('DELETE FROM "User" WHERE id = ?').run(parent.id)
    } finally {
      sqlite.close()
    }
    expect(await harness.database.credentials.findForUse(created.id)).toBeNull()
    expect(
      await credentialServesChild(
        harness.database.credentials,
        await actorOf(child.username),
        created.id,
      ),
    ).toBe(false)
  })
})

// Last: every key sent above is looked for in the logs and in the base.
describe('secrecy of the keys', () => {
  it('redacts the secrets a log line may carry', () => {
    const apiKey = fakeKey('logged')
    harness.app.log.info({
      apiKey,
      body: { apiKey },
      req: { headers: { 'x-api-key': apiKey, authorization: apiKey } },
      headers: { cookie: apiKey, 'cf-access-token': apiKey },
    })
    const line = logs.at(-1)!
    expect(line).not.toContain(apiKey)
    expect(line).toContain('[redacted]')
  })

  it('writes no key to the logs nor in clear to the base', async () => {
    expect(sent.length).toBeGreaterThan(10)
    expect(logs.length).toBeGreaterThan(10)
    const text = logs.join('\n')
    for (const apiKey of sent) expect(text).not.toContain(apiKey)
    const files = await Promise.all(
      ['test.db', 'test.db-wal'].map((name) =>
        readFile(join(harness.folder, name)).catch(() => Buffer.alloc(0)),
      ),
    )
    for (const apiKey of sent)
      for (const file of files) expect(file.includes(apiKey)).toBe(false)
  })
})

describe('server without a keyring key', () => {
  let bare: Awaited<ReturnType<typeof createHarness>>
  beforeAll(async () => {
    bare = await createHarness((database) => ({
      keyring: { repository: database.credentials, sealer: null, verify },
    }))
  })
  afterAll(() => bare?.close())

  it('disables the assistant and keeps the rest', async () => {
    const info = await bare.app.inject({ url: '/api/v1/info' })
    expect(info.json()).toMatchObject({ aiAvailable: false })
    const parent = await bare.signIn('PARENT')
    const request = (method: 'GET' | 'POST' | 'DELETE', url: string) =>
      bare.app.inject({
        method,
        url: '/api/v1' + url,
        headers: { origin, cookie: parent.cookie },
        ...(method === 'POST' && {
          payload: {
            provider: 'ANTHROPIC',
            label: 'Atelier',
            apiKey: fakeKey('bare'),
          },
        }),
      })
    expect((await request('GET', '/provider-credentials')).json()).toEqual([])
    const added = await request('POST', '/provider-credentials')
    expect(added.statusCode).toBe(409)
    expect(added.json()).toEqual({ error: { code: 'FEATURE_UNAVAILABLE' } })
    expect(
      (await request('DELETE', `/provider-credentials/${randomUUID()}`))
        .statusCode,
    ).toBe(404)
    expect((await request('GET', '/me')).statusCode).toBe(200)
    expect(verify).not.toHaveBeenCalled()
  })
})
