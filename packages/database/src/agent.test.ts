import { randomUUID } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaClient } from '../generated/prisma/client.js'
import {
  conversationRetentionMs,
  createDatabase,
  usageRetentionMs,
} from './index'

/**
 * The migration of the assistant's conversations on a base as after T2
 * (accounts, links, a provider key, a session), then the repository on
 * the migrated base.
 */
const migrations = join(import.meta.dirname, '../prisma/migrations')
const target = '20261227120000_agent_conversations'

let folder: string
let database: Awaited<ReturnType<typeof createDatabase>>
/** A second connection of the same library, to delete an account. */
let raw: PrismaClient
const ids = {
  papa: randomUUID(),
  maman: randomUUID(),
  key: randomUUID(),
}

async function apply(sqlite: DatabaseSync, filter: (name: string) => boolean) {
  const names = (await readdir(migrations))
    .filter((name) => !name.endsWith('.toml') && filter(name))
    .sort()
  for (const name of names)
    sqlite.exec(await readFile(join(migrations, name, 'migration.sql'), 'utf8'))
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-agent-db-'))
  const filename = join(folder, 'production.db')
  const sqlite = new DatabaseSync(filename)
  try {
    await apply(sqlite, (name) => name < target)
    const user = sqlite.prepare(
      'INSERT INTO "User" (id, username, email, displayName, passwordHash, role, status, isOperator, householdId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    user.run(
      ids.papa,
      'papa',
      'papa@example.com',
      'Papa',
      'h',
      'PARENT',
      'ACTIVE',
      1,
      'home',
    )
    user.run(
      ids.maman,
      'maman',
      'maman@example.com',
      'Maman',
      'h',
      'PARENT',
      'ACTIVE',
      0,
      'home',
    )
    sqlite
      .prepare(
        'INSERT INTO "ProviderCredential" (id, "ownerId", provider, label, ciphertext, iv, tag, "createdAt", "verifiedAt") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        ids.key,
        ids.papa,
        'ANTHROPIC',
        'Atelier',
        new Uint8Array([1, 2, 3]),
        new Uint8Array(12),
        new Uint8Array(16),
        new Date().toISOString(),
        new Date().toISOString(),
      )
    sqlite
      .prepare(
        'INSERT INTO "Session" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)',
      )
      .run(
        'session-hash',
        ids.papa,
        new Date(Date.now() + 3_600_000).toISOString(),
      )
    // T3's migration, then T4's (the calls of the tools), on the same base.
    await apply(sqlite, (name) => name >= target)
  } finally {
    sqlite.close()
  }
  database = await createDatabase(pathToFileURL(filename).href)
  raw = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
  await raw.$executeRawUnsafe('PRAGMA foreign_keys = ON')
})

afterAll(async () => {
  await database?.close()
  await raw?.$disconnect()
  await rm(folder, { recursive: true, force: true })
})

const ownerTurn = (
  conversationId: string,
  ownerId: string,
  now: Date,
  limit = 50,
) =>
  database.agent.beginTurn({
    conversationId,
    ownerId,
    model: 'claude-sonnet-5-6',
    content: 'Bonjour',
    limit,
    since: new Date(now.getTime() - 60_000),
    now,
    ids: { usage: randomUUID(), user: randomUUID(), assistant: randomUUID() },
  })

/** A turn begun, refused otherwise. */
async function begin(...args: Parameters<typeof ownerTurn>) {
  const begun = await ownerTurn(...args)
  if (typeof begun === 'string') throw new Error(begun)
  return begun
}

async function conversation(ownerId = ids.papa, now = new Date()) {
  return database.agent.createConversation({
    id: randomUUID(),
    ownerId,
    credentialId: ids.key,
    model: 'claude-sonnet-5-6',
    now,
  })
}

describe('agent migration', () => {
  it('keeps the accounts, keys and sessions, with no conversation', async () => {
    expect(await database.auth.findAccount({ username: 'papa' })).toMatchObject(
      {
        role: 'PARENT',
        status: 'ACTIVE',
      },
    )
    expect(await database.credentials.list(ids.papa)).toHaveLength(1)
    expect(await database.agent.listConversations(ids.papa)).toEqual([])
    // No setting stored: the default applies.
    expect(await database.agent.dailyLimit()).toBe(50)
  })
})

describe('agent repository', () => {
  it('reaches only the owner’s conversations', async () => {
    const created = await conversation()
    expect(
      await database.agent.findConversation(created.id, ids.maman),
    ).toBeNull()
    expect(await database.agent.deleteConversation(created.id, ids.maman)).toBe(
      false,
    )
    const begun = await begin(created.id, ids.papa, new Date())
    expect(begun.assistantMessage).toMatchObject({
      status: 'STREAMING',
      content: '',
    })
    expect(
      await database.agent.findConversation(created.id, ids.papa),
    ).toMatchObject({ turns: 1 })
    expect(await database.agent.listConversations(ids.maman)).toEqual([])
    await database.agent.saveProgress(begun.assistantMessage.id, 'Bon')
    expect((await database.agent.messages(created.id))[1]).toMatchObject({
      role: 'ASSISTANT',
      content: 'Bon',
    })
    const [usage] = await raw.agentUsage.findMany({
      where: { conversationId: created.id },
    })
    const finished = await database.agent.finishTurn({
      messageId: begun.assistantMessage.id,
      usageId: usage!.id,
      conversationId: created.id,
      content: 'Bonjour à toi',
      status: 'COMPLETE',
      failure: null,
      inputTokens: 3,
      outputTokens: 4,
      // Whatever the caller adds, only the name, status and size are kept.
      toolCalls: [
        { name: 'inventory_search', status: 'ok', size: 120 },
        { name: 'unknown', status: 'error', size: 40, output: 'secret' },
      ] as { name: string; status: string; size: number }[],
      now: new Date(),
    })
    expect(finished).toMatchObject({
      content: 'Bonjour à toi',
      outputTokens: 4,
    })
    expect(JSON.parse(finished!.toolCalls)).toEqual([
      { name: 'inventory_search', status: 'ok', size: 120 },
      { name: 'unknown', status: 'error', size: 40 },
    ])
    // The usage journal counts the calls, without their names.
    expect(
      await raw.agentUsage.findMany({
        where: { conversationId: created.id },
        select: { toolCalls: true },
      }),
    ).toEqual([{ toolCalls: 2 }])
    // Saving after the end changes nothing.
    await database.agent.saveProgress(begun.assistantMessage.id, 'Bon')
    expect((await database.agent.messages(created.id))[1]?.content).toBe(
      'Bonjour à toi',
    )
    expect(await database.agent.deleteConversation(created.id, ids.papa)).toBe(
      true,
    )
    expect(await database.agent.messages(created.id)).toEqual([])
    expect(
      await database.agent.finishTurn({
        messageId: begun.assistantMessage.id,
        usageId: randomUUID(),
        conversationId: created.id,
        content: '',
        status: 'STOPPED',
        failure: null,
        inputTokens: null,
        outputTokens: null,
        toolCalls: [],
        now: new Date(),
      }),
    ).toBeNull()
  })

  it('begins a child’s turn only in the session it was checked in', async () => {
    const created = await database.agent.createConversation({
      id: randomUUID(),
      ownerId: ids.papa,
      credentialId: ids.key,
      model: 'claude-sonnet-5-6',
      now: new Date(),
      sessionHash: 'session-a',
    })
    const turn = (sessionHash: string) =>
      database.agent.beginTurn({
        conversationId: created.id,
        ownerId: ids.papa,
        model: 'claude-sonnet-5-6',
        content: 'Bonjour',
        limit: 100,
        since: new Date(Date.now() - 60_000),
        now: new Date(),
        ids: {
          usage: randomUUID(),
          user: randomUUID(),
          assistant: randomUUID(),
        },
        sessionHash,
      })
    expect(await turn('session-b')).toBe('SESSION_CLOSED')
    // Closed by an escalation meanwhile: nothing begins, nothing is used.
    await database.agent.closeSession(created.id)
    expect(await turn('session-a')).toBe('SESSION_CLOSED')
    expect(await database.agent.messages(created.id)).toEqual([])
    expect(
      await raw.agentUsage.count({ where: { conversationId: created.id } }),
    ).toBe(0)
  })

  it('counts the turns of the day with the write, past a deleted conversation', async () => {
    const now = new Date()
    const first = await conversation(ids.maman)
    await begin(first.id, ids.maman, now, 1)
    await database.agent.deleteConversation(first.id, ids.maman)
    // Deleted meanwhile: refused without using the limit.
    expect(await ownerTurn(first.id, ids.maman, now, 5)).toBe('MISSING')
    const second = await conversation(ids.maman)
    expect(await ownerTurn(second.id, ids.maman, now, 1)).toBe('LIMIT')
    expect(
      await database.agent.usedSince(
        ids.maman,
        new Date(now.getTime() - 60_000),
      ),
    ).toBe(1)
    expect(await database.agent.setDailyLimit(3, now)).toBe(3)
    expect(await database.agent.dailyLimit()).toBe(3)
    await database.agent.setDailyLimit(50, now)
  })

  it('tells interrupted a turn whose end was not stored, while it streams', async () => {
    const created = await conversation()
    const begun = await begin(created.id, ids.papa, new Date())
    const id = begun.assistantMessage.id
    expect((await database.agent.failStreaming(id, 'Début')).count).toBe(1)
    expect((await database.agent.messages(created.id))[1]).toMatchObject({
      content: 'Début',
      status: 'FAILED',
      failure: 'INTERRUPTED',
    })
    expect((await database.agent.failStreaming(id, '')).count).toBe(0)
  })

  it('lists the latest conversations only', async () => {
    const owner = randomUUID()
    await raw.user.create({
      data: {
        id: owner,
        username: `liste-${owner.slice(0, 8)}`,
        displayName: 'Liste',
        role: 'PARENT',
        status: 'ACTIVE',
        passwordHash: 'unused',
        householdId: (
          await raw.user.findUniqueOrThrow({ where: { id: ids.papa } })
        ).householdId,
      },
    })
    const start = Date.now()
    for (let index = 0; index < 22; index++)
      await database.agent.createConversation({
        id: randomUUID(),
        ownerId: owner,
        credentialId: ids.key,
        model: 'claude-sonnet-5-6',
        now: new Date(start + index * 1000),
      })
    const listed = await database.agent.listConversations(owner)
    expect(listed).toHaveLength(20)
    expect(listed[0]!.updatedAt.getTime()).toBe(start + 21_000)
    expect(Object.keys(listed[0]!).sort()).toEqual(['id', 'updatedAt'])
  })

  it('tells the turns left streaming by a stop as interrupted', async () => {
    const created = await conversation()
    const begun = await begin(created.id, ids.papa, new Date())
    expect(await database.agent.failInterrupted()).toBe(1)
    expect((await database.agent.messages(created.id))[1]).toMatchObject({
      id: begun.assistantMessage.id,
      status: 'FAILED',
      failure: 'INTERRUPTED',
    })
  })

  it('purges the conversations at 30 days and the usage at a year', async () => {
    const now = new Date()
    const old = await conversation(
      ids.papa,
      new Date(now.getTime() - conversationRetentionMs),
    )
    const recent = await conversation(
      ids.papa,
      new Date(now.getTime() - conversationRetentionMs + 60_000),
    )
    await begin(old.id, ids.papa, new Date(now.getTime() - usageRetentionMs))
    const counts = await database.agent.purge(now)
    expect(counts.conversations).toBeGreaterThanOrEqual(1)
    expect(counts.usage).toBeGreaterThanOrEqual(1)
    expect(await database.agent.findConversation(old.id, ids.papa)).toBeNull()
    expect(
      await database.agent.findConversation(recent.id, ids.papa),
    ).not.toBeNull()
  })

  it('keeps a conversation without its key, and drops it with the account', async () => {
    const created = await conversation()
    await database.credentials.remove(ids.key, ids.papa)
    expect(
      await database.agent.findConversation(created.id, ids.papa),
    ).toMatchObject({
      credentialId: null,
    })
    await begin(created.id, ids.papa, new Date())
    await raw.user.delete({ where: { id: ids.papa } })
    expect(
      await raw.agentConversation.count({ where: { ownerId: ids.papa } }),
    ).toBe(0)
    expect(
      await raw.agentMessage.count({ where: { conversationId: created.id } }),
    ).toBe(0)
    expect(await raw.agentUsage.count({ where: { ownerId: ids.papa } })).toBe(0)
  })
})
