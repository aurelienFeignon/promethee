import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { workshopPrivilegeCodes } from '@promethee/contracts'
import type { WorkshopPrivilegeCode } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { createApp } from '../app'
import { hashPassword } from '../modules/auth/password'
import type { AuthOptions } from '../modules/auth/routes'
import type { Sealer } from '../modules/keyring/sealing'

type Database = Awaited<ReturnType<typeof createDatabase>>

export const origin = 'http://localhost:5173'

/** Household of the accounts created by `signIn`. */
export const testHousehold = '00000000-0000-4000-8000-000000000001'

/**
 * The frames of a Server-Sent Events stream, read as they come: `next`
 * gives the raw frame, null at the end; `nextEvent` the next `data:`
 * frame parsed, heartbeats skipped, null at the end.
 */
export function sseFrames(response: Response) {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  async function next(): Promise<string | null> {
    while (!buffer.includes('\n\n')) {
      const { done, value } = await reader.read()
      if (done) return null
      buffer += value
    }
    const end = buffer.indexOf('\n\n')
    const frame = buffer.slice(0, end)
    buffer = buffer.slice(end + 2)
    return frame
  }
  async function nextEvent(): Promise<Record<string, unknown> | null> {
    for (;;) {
      const frame = await next()
      if (frame === null) return null
      if (frame.startsWith('data: ')) return JSON.parse(frame.slice(6))
    }
  }
  return {
    next,
    nextEvent,
    /** Every event left, once the server has ended the stream. */
    async events() {
      const events: Record<string, unknown>[] = []
      for (let event = await nextEvent(); event; event = await nextEvent())
        events.push(event)
      return events
    },
    /** Resolves once the server has ended the stream. */
    async ended() {
      while ((await next()) !== null);
      return true
    },
  }
}

/** A provider key stored directly, without the route nor its check. */
export async function storeCredential(
  database: Database,
  sealer: Sealer,
  ownerId: string,
  {
    key,
    id = randomUUID(),
    label = 'Atelier',
  }: {
    key: string
    id?: string
    label?: string
  },
) {
  await database.credentials.create(
    {
      id,
      ownerId,
      provider: 'ANTHROPIC',
      label,
      createdAt: new Date(),
      ...sealer.seal({ id, ownerId, provider: 'ANTHROPIC' }, key),
    },
    5,
  )
  return id
}

/**
 * An adult of the test household, its provider key and a conversation on
 * it, stored directly: each call has its own account, so its own limit.
 */
export async function adultConversation(
  database: Database,
  sealer: Sealer,
  { key, model = 'claude-haiku-5-5' }: { key: string; model?: string },
) {
  const owner = await database.auth.createAccount({
    email: `${randomUUID()}@example.com`,
    displayName: 'Adulte',
    role: 'PARENT',
    passwordHash: 'unused',
    householdId: testHousehold,
  })
  const credentialId = await storeCredential(database, sealer, owner.id, {
    key,
  })
  const conversation = await database.agent.createConversation({
    id: randomUUID(),
    ownerId: owner.id,
    credentialId,
    model,
    now: new Date(),
  })
  return { ownerId: owner.id, credentialId, conversationId: conversation.id }
}

/**
 * Copies the SQLite template migrated once by `vitest.global-setup.ts` into
 * `folder` and returns the URL of the copy.
 */
export async function migratedDatabaseUrl(folder: string): Promise<string> {
  const template = process.env.PROMETHEE_TEST_DATABASE
  if (!template) {
    throw new Error(
      'PROMETHEE_TEST_DATABASE is not set: run the tests through Vitest so the global setup migrates the template database.',
    )
  }
  const file = join(folder, 'test.db')
  await copyFile(template, file)
  return pathToFileURL(file).href
}

/**
 * Starts the API on a freshly migrated SQLite file in its own temporary folder.
 * `configure` chooses the modules (and may wrap their repositories).
 */
export async function createHarness(
  configure: (database: Database, folder: string) => Partial<AuthOptions>,
  origins: Iterable<string> = [origin],
  logs?: string[],
) {
  const folder = await mkdtemp(join(tmpdir(), 'promethee-api-'))
  const url = await migratedDatabaseUrl(folder)
  const database = await createDatabase(url)
  const app = await createApp({
    checkDatabase: database.check,
    ...(logs && {
      logLevel: 'trace',
      logStream: { write: (line: string) => void logs.push(line) },
    }),
    auth: {
      repository: database.auth,
      accounts: database.accounts,
      origins: new Set(origins),
      ...configure(database, folder),
    },
  })

  /**
   * Creates an approved account with a valid session and returns its
   * cookie. A parent is the operator unless `operator` is false. A child is
   * linked to `guardian` (a new parent by default) and holds `grants`, every
   * workshop code by default, as a former learner after the migration.
   */
  async function signIn(
    role: 'PARENT' | 'CHILD',
    {
      operator = true,
      guardian,
      grants = workshopPrivilegeCodes,
      status = 'ACTIVE',
    }: {
      operator?: boolean
      guardian?: string
      grants?: readonly WorkshopPrivilegeCode[]
      status?: 'ACTIVE' | 'PENDING_APPROVAL' | 'PENDING_CLAIM'
    } = {},
  ) {
    const adult = (isOperator: boolean) =>
      database.auth.createAccount({
        email: `${randomUUID()}@example.com`,
        displayName: isOperator ? 'Test Admin' : 'Test Guardian',
        role: 'PARENT',
        passwordHash: 'unused',
        isOperator,
        householdId: testHousehold,
      })
    let account: Awaited<ReturnType<typeof adult>>
    let guardianId: string | undefined
    if (role === 'PARENT' && status === 'ACTIVE')
      account = await adult(operator)
    else if (status !== 'ACTIVE')
      account = await database.auth.createAccount({
        email: role === 'PARENT' ? `${randomUUID()}@example.com` : null,
        displayName: 'Test Pending',
        role,
        passwordHash: 'unused',
        status,
      })
    else {
      guardianId = guardian ?? (await adult(false)).id
      const username = `c-${randomBytes(8).toString('hex')}`
      await database.accounts.createActive(
        { role: 'CHILD', username, guardianId, birth: null, grants },
        {
          displayName: 'Test Learner',
          passwordHash: 'unused',
          householdId: testHousehold,
        },
        new Date(),
      )
      account = (await database.auth.findAccount({ username }))!
    }
    const token = randomBytes(32).toString('hex')
    await database.auth.createSession(
      account.id,
      createHash('sha256').update(token).digest('hex'),
      new Date(Date.now() + 60_000),
      new Date(),
    )
    return { ...account, guardianId, cookie: 'promethee_session=' + token }
  }

  let address = 0
  /**
   * A request of the API under `/api/v1`, from the allowed origin. Each
   * comes from its own address, under its own attempt limits, unless
   * `remoteAddress` names one.
   */
  function send(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    {
      cookie,
      payload,
      remoteAddress = `10.100.${Math.floor(++address / 250)}.${address % 250}`,
      headers = {},
    }: {
      cookie?: string
      payload?: object
      remoteAddress?: string
      headers?: Record<string, string>
    } = {},
  ) {
    return app.inject({
      method,
      url: '/api/v1' + url,
      remoteAddress,
      headers: { origin, ...(cookie && { cookie }), ...headers },
      ...(payload && { payload }),
    })
  }

  const hashes = new Map<string, Promise<string>>()
  /**
   * Creates an approved adult with `password`, hashed once per harness,
   * and signs it in by the browser: its session can be reconfirmed.
   */
  async function signInWithPassword(
    password: string,
    {
      email = `${randomUUID()}@example.com`,
      operator = false,
    }: { email?: string; operator?: boolean } = {},
  ) {
    if (!hashes.has(password)) hashes.set(password, hashPassword(password))
    const account = await database.auth.createAccount({
      email,
      displayName: email.split('@')[0]!,
      role: 'PARENT',
      passwordHash: await hashes.get(password)!,
      isOperator: operator,
      householdId: testHousehold,
    })
    const login = await send('POST', '/auth/login', {
      payload: { email, password },
    })
    if (login.statusCode !== 200)
      throw new Error(`Sign-in refused: ${login.statusCode}`)
    const cookie = String(login.headers['set-cookie']).split(';')[0]!
    return { ...account, cookie }
  }

  async function close() {
    await app.close()
    await database.close()
    await rm(folder, { recursive: true, force: true })
  }

  return { app, database, folder, signIn, signInWithPassword, send, close }
}
