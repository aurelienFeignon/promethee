import { randomUUID } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaClient } from '../generated/prisma/client.js'
import { createDatabase } from './index'

/**
 * The keyring migration on a base populated as after T1 (accounts, links,
 * privileges, sessions), then the repository on the migrated base.
 */
const migrations = join(import.meta.dirname, '../prisma/migrations')
const target = '20261226120000_provider_credentials'

let folder: string
let filename: string
let database: Awaited<ReturnType<typeof createDatabase>>
/**
 * A second connection through the same SQLite library as the API's: a
 * connection of another copy (node:sqlite) would break the file locks of
 * the process once closed.
 */
let raw: PrismaClient
const ids = { papa: randomUUID(), louve: randomUUID(), maman: randomUUID() }
const sealed = (byte: number) => ({
  ciphertext: new Uint8Array([byte, byte, byte]),
  iv: new Uint8Array(12).fill(byte),
  tag: new Uint8Array(16).fill(byte),
})

async function apply(sqlite: DatabaseSync, filter: (name: string) => boolean) {
  const names = (await readdir(migrations))
    .filter((name) => !name.endsWith('.toml') && filter(name))
    .sort()
  for (const name of names)
    sqlite.exec(await readFile(join(migrations, name, 'migration.sql'), 'utf8'))
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-keyring-'))
  filename = join(folder, 'production.db')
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
    user.run(
      ids.louve,
      'louve',
      null,
      'Louve',
      'h',
      'CHILD',
      'ACTIVE',
      0,
      'home',
    )
    sqlite
      .prepare(
        'INSERT INTO "GuardianLink" (id, "childId", "guardianId", status) VALUES (?, ?, ?, ?)',
      )
      .run(randomUUID(), ids.louve, ids.papa, 'ACTIVE')
    sqlite
      .prepare(
        'INSERT INTO "PrivilegeGrant" (id, "childId", code, mode, "grantedAt") VALUES (?, ?, ?, ?, ?)',
      )
      .run(
        randomUUID(),
        ids.louve,
        'courses.read',
        'AUTONOMOUS',
        new Date().toISOString(),
      )
    // The migration, then the later ones, as a deployment applies them.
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

describe('keyring migration', () => {
  it('keeps every account, link and privilege, with an empty keyring', async () => {
    const papa = await database.auth.findAccount({ username: 'papa' })
    expect(papa).toMatchObject({ role: 'PARENT', status: 'ACTIVE' })
    expect(await database.accounts.listChildIds(ids.papa)).toEqual([ids.louve])
    const louve = await database.auth.findAccount({ username: 'louve' })
    expect(louve?.privileges).toEqual([
      {
        code: 'courses.read',
        mode: 'AUTONOMOUS',
        grantedById: null,
        config: null,
        noticeVersion: null,
        consentAt: null,
        childAssentAt: null,
      },
    ])
    expect(await database.credentials.list(ids.papa)).toEqual([])
  })
})

describe('credentials repository', () => {
  it('reaches only the keys of their owner', async () => {
    const now = new Date('2026-12-26T10:00:00.000Z')
    const id = randomUUID()
    const created = await database.credentials.create(
      {
        id,
        ownerId: ids.maman,
        provider: 'ANTHROPIC',
        label: 'Atelier',
        createdAt: now,
        ...sealed(1),
      },
      5,
    )
    // Metadata only: the sealed key never leaves the repository.
    expect(created).toEqual({
      id,
      provider: 'ANTHROPIC',
      label: 'Atelier',
      createdAt: now,
      verifiedAt: now,
    })
    expect(await database.credentials.count(ids.maman)).toBe(1)
    expect(await database.credentials.list(ids.papa)).toEqual([])
    expect(await database.credentials.findOwned(id, ids.papa)).toBeNull()
    expect(
      await database.credentials.replace(id, ids.papa, {
        label: 'Volée',
        verifiedAt: now,
        ...sealed(2),
      }),
    ).toBeNull()
    expect(await database.credentials.remove(id, ids.papa)).toBe(false)

    const later = new Date('2026-12-26T11:00:00.000Z')
    expect(
      await database.credentials.replace(id, ids.maman, {
        label: 'Atelier 2',
        verifiedAt: later,
        ...sealed(3),
      }),
    ).toMatchObject({ label: 'Atelier 2', createdAt: now, verifiedAt: later })
    expect(await database.credentials.findOwned(id, ids.maman)).toEqual({
      provider: 'ANTHROPIC',
    })
    const [row] = await raw.providerCredential.findMany({
      where: { id },
      select: { ciphertext: true },
    })
    expect(new Uint8Array(row!.ciphertext)).toEqual(new Uint8Array([3, 3, 3]))
    expect(await database.credentials.remove(id, ids.maman)).toBe(true)
    expect(await database.credentials.list(ids.maman)).toEqual([])
    expect(
      await database.credentials.replace(id, ids.maman, {
        label: 'Partie',
        verifiedAt: later,
        ...sealed(4),
      }),
    ).toBeNull()
  })

  it('stores no key past the limit, counted with the write', async () => {
    const key = (byte: number) => ({
      id: randomUUID(),
      ownerId: ids.maman,
      provider: 'ANTHROPIC' as const,
      label: `Clé ${byte}`,
      createdAt: new Date(),
      ...sealed(byte),
    })
    const [first, second] = await Promise.all([
      database.credentials.create(key(5), 1),
      database.credentials.create(key(6), 1),
    ])
    expect([first, second].filter(Boolean)).toHaveLength(1)
    expect(await database.credentials.count(ids.maman)).toBe(1)
    for (const { id } of await database.credentials.list(ids.maman))
      await database.credentials.remove(id, ids.maman)
  })

  it('names the owner and the author of ai.chat, never the sealed key', async () => {
    const id = randomUUID()
    await database.credentials.create(
      {
        id,
        ownerId: ids.maman,
        provider: 'ANTHROPIC',
        label: 'Enfant',
        createdAt: new Date(),
        ...sealed(7),
      },
      5,
    )
    // No ai.chat grant yet: nothing to serve.
    expect(await database.credentials.findForChild(id, ids.louve)).toBeNull()
    await raw.privilegeGrant.create({
      data: {
        childId: ids.louve,
        code: 'ai.chat',
        mode: 'WITH_ADULT',
        grantedById: ids.maman,
        grantedAt: new Date(),
      },
    })
    expect(await database.credentials.findForChild(id, ids.louve)).toEqual({
      ownerId: ids.maman,
      owner: { role: 'PARENT', status: 'ACTIVE' },
      grantedById: ids.maman,
    })
    expect(
      await database.credentials.findForChild(randomUUID(), ids.louve),
    ).toBeNull()
  })

  it('deletes the keys with the account of their owner', async () => {
    const id = randomUUID()
    await database.credentials.create(
      {
        id,
        ownerId: ids.papa,
        provider: 'ANTHROPIC',
        label: 'Maison',
        createdAt: new Date(),
        ...sealed(4),
      },
      5,
    )
    expect(await database.credentials.list(ids.papa)).toHaveLength(1)
    await raw.user.delete({ where: { id: ids.papa } })
    expect(await database.credentials.list(ids.papa)).toEqual([])
    expect(await database.credentials.findOwned(id, ids.papa)).toBeNull()
  })
})
