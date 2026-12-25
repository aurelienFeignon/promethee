import { randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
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
import type { SealedKey } from '@promethee/database'
import { createHarness, origin } from '../../test/harness'
import { toActor } from '../access/access'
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
/** Credentials read as gone at replacement, as when deleted meanwhile. */
const vanishing = new Set<string>()
/** Every key sent in this file, looked for in the logs and the base. */
const sent: string[] = []
/** The sealed keys written to the repository, by credential. */
const written = new Map<string, SealedKey>()
const keep = ({ ciphertext, iv, tag }: SealedKey) => ({ ciphertext, iv, tag })

beforeAll(async () => {
  harness = await createHarness(
    (database) => ({
      keyring: {
        repository: {
          ...database.credentials,
          create: (data, limit) => {
            written.set(data.id, keep(data))
            return database.credentials.create(data, limit)
          },
          replace: (id, ownerId, data) => {
            if (vanishing.has(id)) return Promise.resolve(null)
            written.set(id, keep(data))
            return database.credentials.replace(id, ownerId, data)
          },
        },
        sealer,
        verify,
      },
    }),
    undefined,
    logs,
  )
  // A careless handler: it logs the body of every request, at the top,
  // one and two levels down. The redaction must hide it all.
  harness.app.addHook('preHandler', async (request) => {
    if (request.body === undefined) return
    // Copies: the redaction must not touch the body the handler reads.
    const body = () => structuredClone(request.body)
    request.log.info(
      {
        body: body(),
        request: { body: body() },
        err: { cause: { body: body() } },
      },
      'Test body logged',
    )
  })
})
afterAll(() => harness?.close())
beforeEach(() => {
  verify.mockReset()
  verify.mockResolvedValue('valid')
})
afterEach(() => vi.useRealTimers())

const send: (typeof harness)['send'] = (...request) => harness.send(...request)
const adult = () => harness.signInWithPassword(password)

/** The sealed key of a credential, as last written. */
const storedKey = (id: string) => written.get(id)!

async function reconfirmed() {
  const parent = await adult()
  const response = await send('POST', '/auth/reconfirm', {
    cookie: parent.cookie,
    payload: { password },
  })
  expect(response.statusCode).toBe(200)
  return parent
}

/** A key stored directly, without the route nor its attempts. */
async function stored(ownerId: string, id = randomUUID()) {
  await harness.database.credentials.create(
    {
      id,
      ownerId,
      provider: 'ANTHROPIC',
      label: 'Stockée',
      createdAt: new Date(),
      ...sealer.seal({ id, ownerId, provider: 'ANTHROPIC' }, fakeKey('stored')),
    },
    5,
  )
  return id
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
    expect(verify).toHaveBeenCalledWith('ANTHROPIC', apiKey, expect.anything())
    expect(response.body).not.toContain(apiKey)
    expect(await list(parent.cookie)).toEqual([created])

    // Sealed for this credential, this owner and this provider.
    expect(
      sealer.open(
        { id: created.id, ownerId: parent.id, provider: 'ANTHROPIC' },
        storedKey(created.id),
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

  it.each([
    ['an unknown provider', { provider: 'GEMINI' }],
    // OpenAI and Mistral come in T11.
    ['OpenAI', { provider: 'OPENAI' }],
    ['Mistral', { provider: 'MISTRAL' }],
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
    expect(
      sealer.open(
        { id: created.id, ownerId: parent.id, provider: 'ANTHROPIC' },
        storedKey(created.id),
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
    await stored(parent.id, id)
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

  it('keeps the limit under concurrent additions', async () => {
    const parent = await reconfirmed()
    for (let index = 0; index < 4; index++) await stored(parent.id)
    // Both additions pass the first count before either is stored.
    let calls = 0
    let release!: () => void
    const both = new Promise<void>((resolve) => (release = resolve))
    verify.mockImplementation(async () => {
      if (++calls === 2) release()
      await both
      return 'valid'
    })
    const answers = await Promise.all([add(parent.cookie), add(parent.cookie)])
    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([
      201, 409,
    ])
    expect(
      answers.find(({ statusCode }) => statusCode === 409)?.json(),
    ).toEqual({ error: { code: 'CREDENTIAL_LIMIT', params: { limit: 5 } } })
    expect(await list(parent.cookie)).toHaveLength(5)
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
  const accounts = () => harness.database.accounts
  /** The child's account as `can()` reads it at each request. */
  const actorOf = async (username: string) =>
    toActor((await harness.database.auth.findAccount({ username }))!)
  /** An `ai.chat` grant, which no route opens before T5. */
  const chat = (childId: string, actorId: string, on: boolean) =>
    accounts().changePrivileges(
      childId,
      actorId,
      on
        ? { grant: [{ code: 'ai.chat', mode: 'WITH_ADULT' }], revoke: [] }
        : { grant: [], revoke: ['ai.chat'] },
      new Date(),
    )
  const serves = async (username: string, credentialId: string) =>
    credentialServesChild(
      harness.database.credentials,
      await actorOf(username),
      credentialId,
    )

  it('serves with the key of the adult who granted ai.chat only', async () => {
    const parent = await adult()
    const key = await stored(parent.id)
    const child = await harness.signIn('CHILD', { guardian: parent.id })
    // Without an ai.chat grant, no key serves.
    expect(await serves(child.username, key)).toBe(false)
    expect(await chat(child.id, parent.id, true)).toEqual({ result: 'saved' })
    expect(await serves(child.username, key)).toBe(true)

    // The second guardian's key does not serve: it did not grant ai.chat.
    const second = await adult()
    const hash = randomUUID()
    await accounts().openGuardianInvitation(
      child.id,
      parent.id,
      hash,
      new Date(Date.now() + 60_000),
    )
    await accounts().claim(second.id, hash, new Date())
    expect((await actorOf(child.username)).guardianIds).toContain(second.id)
    expect(await serves(child.username, await stored(second.id))).toBe(false)
    // Neither another child, nor an adult, is served by it.
    const stranger = await harness.signIn('CHILD')
    await chat(stranger.id, stranger.guardianId!, true)
    expect(await serves(stranger.username, key)).toBe(false)
    expect(await serves(parent.username, key)).toBe(false)

    // A revoked grant, then a deleted key, cut the child at once.
    await chat(child.id, parent.id, false)
    expect(await serves(child.username, key)).toBe(false)
    await chat(child.id, parent.id, true)
    expect(await serves(child.username, key)).toBe(true)
    await send('DELETE', `/provider-credentials/${key}`, {
      cookie: parent.cookie,
    })
    expect(await serves(child.username, key)).toBe(false)
  })

  it.each([
    [
      'an owner awaiting approval',
      { role: 'PARENT', status: 'PENDING_APPROVAL' },
    ],
    ['an owner who is not an adult', { role: 'CHILD', status: 'ACTIVE' }],
  ] as const)('refuses the key of %s', async (_name, owner) => {
    const parent = await adult()
    const child = await harness.signIn('CHILD', { guardian: parent.id })
    const found = { ownerId: parent.id, grantedById: parent.id, owner }
    expect(
      await credentialServesChild(
        { findForChild: async () => found },
        await actorOf(child.username),
        randomUUID(),
      ),
    ).toBe(false)
    expect(
      await credentialServesChild(
        {
          findForChild: async () => ({
            ...found,
            owner: { role: 'PARENT', status: 'ACTIVE' },
          }),
        },
        await actorOf(child.username),
        randomUUID(),
      ),
    ).toBe(true)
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
      err: { cause: { apiKey, body: apiKey } },
    })
    const line = logs.at(-1)!
    expect(line).not.toContain(apiKey)
    expect(line).toContain('[redacted]')
  })

  it('redacts the bodies a handler logs, down to two levels', () => {
    const lines = logs.filter((line) => line.includes('Test body logged'))
    expect(lines.length).toBeGreaterThan(10)
    for (const line of lines) {
      const { body, request, err } = JSON.parse(line) as Record<string, unknown>
      expect(body).toBe('[redacted]')
      expect(request).toEqual({ body: '[redacted]' })
      expect(err).toEqual({ cause: { body: '[redacted]' } })
    }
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
