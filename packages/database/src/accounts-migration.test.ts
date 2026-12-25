import { randomUUID } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { workshopPrivilegeCodes } from '@promethee/contracts'
import { createDatabase } from './index'

/**
 * The accounts migration on a base populated as in production: the
 * migrations before it, then accounts, sessions, device keys and data of
 * every kind, then the migration itself.
 */
const migrations = join(import.meta.dirname, '../prisma/migrations')
const target = '20261225120000_accounts_privileges'

let folder: string
let filename: string
const now = new Date()
const year = now.getUTCFullYear()
const ids = {
  papa: randomUUID(),
  maman: randomUUID(),
  louve: randomUUID(),
  noBirth: randomUUID(),
  adultLearner: randomUUID(),
  project: randomUUID(),
  device: randomUUID(),
}

async function apply(sqlite: DatabaseSync, filter: (name: string) => boolean) {
  const names = (await readdir(migrations))
    .filter((name) => !name.endsWith('.toml') && filter(name))
    .sort()
  for (const name of names)
    sqlite.exec(await readFile(join(migrations, name, 'migration.sql'), 'utf8'))
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-migration-'))
  filename = join(folder, 'production.db')
  const sqlite = new DatabaseSync(filename)
  try {
    await apply(sqlite, (name) => name < target)
    const user = sqlite.prepare(
      'INSERT INTO "User" (id, username, email, displayName, passwordHash, role, birthYear, birthMonth) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
    // Insertion order, as the accounts were created: the first ADMIN is
    // the operator, whatever its identifier.
    user.run(
      ids.papa,
      'papa',
      'papa@example.com',
      'Papa',
      'hash',
      'ADMIN',
      null,
      null,
    )
    user.run(
      ids.louve,
      'louve',
      'louve@example.com',
      'Louve',
      'hash',
      'LEARNER',
      year - 10,
      1,
    )
    user.run(
      ids.maman,
      'maman',
      'maman@example.com',
      'Maman',
      'hash',
      'ADMIN',
      null,
      null,
    )
    user.run(ids.noBirth, 'zoe', null, 'Zoé', 'hash', 'LEARNER', null, null)
    user.run(
      ids.adultLearner,
      'tom',
      'tom@example.com',
      'Tom',
      'hash',
      'LEARNER',
      year - 19,
      1,
    )
    sqlite
      .prepare(
        'INSERT INTO "Session" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)',
      )
      .run(
        'session-hash',
        ids.louve,
        new Date(Date.now() + 3_600_000).toISOString(),
      )
    sqlite
      .prepare(
        'INSERT INTO "DeviceToken" (id, "userId", name, "tokenHash") VALUES (?, ?, ?, ?)',
      )
      .run(ids.device, ids.louve, 'Pixel', 'device-hash')
    sqlite
      .prepare(
        'INSERT INTO "Project" (id, title, description, "createdById") VALUES (?, ?, ?, ?)',
      )
      .run(ids.project, 'Robot', '', ids.louve)
    // The base before the migration, as the API reads it today.
    expect(
      sqlite.prepare('SELECT count(*) AS count FROM "User"').get(),
    ).toEqual({ count: 5 })
    // The migration, then the later ones, as a deployment applies them.
    await apply(sqlite, (name) => name >= target)
  } finally {
    sqlite.close()
  }
})

afterAll(() => rm(folder, { recursive: true, force: true }))

describe('accounts migration', () => {
  it('makes the first ADMIN the operator and every ADMIN an approved parent', async () => {
    const database = await createDatabase(pathToFileURL(filename).href)
    try {
      const papa = await database.auth.findAccount({ username: 'papa' })
      const maman = await database.auth.findAccount({ username: 'maman' })
      expect(papa).toMatchObject({
        role: 'PARENT',
        status: 'ACTIVE',
        isOperator: true,
        householdId: expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        ),
      })
      expect(maman).toMatchObject({
        role: 'PARENT',
        status: 'ACTIVE',
        isOperator: false,
        householdId: papa!.householdId,
      })
      // Of age by its birth month: an approved parent, not a child.
      expect(
        await database.auth.findAccount({ username: 'tom' }),
      ).toMatchObject({ role: 'PARENT', status: 'ACTIVE', isOperator: false })
    } finally {
      await database.close()
    }
  })

  it('links every learner to the operator with its former rights', async () => {
    const database = await createDatabase(pathToFileURL(filename).href)
    try {
      for (const username of ['louve', 'zoe']) {
        const child = await database.auth.findAccount({ username })
        expect(child).toMatchObject({
          role: 'CHILD',
          status: 'ACTIVE',
          guardians: [{ guardianId: ids.papa }],
        })
        expect(child!.privileges.map(({ code }) => code).sort()).toEqual(
          [...workshopPrivilegeCodes].sort(),
        )
        expect(
          child!.privileges.every(({ mode }) => mode === 'AUTONOMOUS'),
        ).toBe(true)
      }
      // Its email, birth month, session, device key and data stay.
      const louve = await database.auth.findAccount({
        email: 'louve@example.com',
      })
      expect(louve).toMatchObject({ birthYear: year - 10, birthMonth: 1 })
      expect(
        await database.auth.findProfile('session-hash', new Date()),
      ).toMatchObject({ id: ids.louve })
      expect(
        await database.auth.findDeviceProfile('device-hash', new Date()),
      ).toMatchObject({ deviceId: ids.device })
      expect(await database.projects.get(ids.project)).toMatchObject({
        title: 'Robot',
      })
      // Each grant is in the journal, by the operator.
      const journal = await database.accounts.journal(ids.louve, 0, 50)
      expect(journal).toHaveLength(workshopPrivilegeCodes.length)
      expect(journal[0]).toMatchObject({
        type: 'GRANTED',
        mode: 'AUTONOMOUS',
        actor: { displayName: 'Papa' },
      })
    } finally {
      await database.close()
    }
  })

  it('keeps the former roles until the contraction, and nobody holds one', () => {
    const sqlite = new DatabaseSync(filename, { readOnly: true })
    try {
      expect(
        sqlite
          .prepare(
            'SELECT username, role, "legacyRole" FROM "User" ORDER BY rowid',
          )
          .all(),
      ).toEqual([
        { username: 'papa', role: 'PARENT', legacyRole: 'ADMIN' },
        { username: 'louve', role: 'CHILD', legacyRole: 'LEARNER' },
        { username: 'maman', role: 'PARENT', legacyRole: 'ADMIN' },
        { username: 'zoe', role: 'CHILD', legacyRole: 'LEARNER' },
        { username: 'tom', role: 'PARENT', legacyRole: 'LEARNER' },
      ])
      // Distinct identifiers for every row the migration wrote.
      const grants = sqlite
        .prepare(
          'SELECT count(DISTINCT id) AS ids, count(*) AS rows FROM "PrivilegeGrant"',
        )
        .get() as { ids: number; rows: number }
      expect(grants).toEqual({ ids: 26, rows: 26 })
      expect(
        sqlite.prepare('SELECT count(*) AS count FROM "PrivilegeEvent"').get(),
      ).toEqual({ count: 26 })
      expect(
        sqlite
          .prepare('SELECT count(DISTINCT "householdId") AS count FROM "User"')
          .get(),
      ).toEqual({ count: 1 })
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([])
    } finally {
      sqlite.close()
    }
  })

  it('leaves a second ADMIN without any child, to be invited or linked', async () => {
    const database = await createDatabase(pathToFileURL(filename).href)
    try {
      expect(await database.accounts.listChildIds(ids.papa)).toHaveLength(2)
      expect(await database.accounts.listChildIds(ids.maman)).toEqual([])
    } finally {
      await database.close()
    }
  })

  it('leaves learners without guardian on a base without ADMIN', async () => {
    const file = join(folder, 'no-admin.db')
    const sqlite = new DatabaseSync(file)
    try {
      await apply(sqlite, (name) => name < target)
      sqlite
        .prepare(
          'INSERT INTO "User" (id, username, email, displayName, passwordHash, role, birthYear, birthMonth) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .run(randomUUID(), 'solo', null, 'Solo', 'hash', 'LEARNER', year - 9, 3)
      await apply(sqlite, (name) => name === target)
      expect(
        sqlite
          .prepare(
            'SELECT role, status, "isOperator", "householdId" IS NOT NULL AS household FROM "User"',
          )
          .all(),
      ).toEqual([
        { role: 'CHILD', status: 'ACTIVE', isOperator: 0, household: 1 },
      ])
      // No operator to link it to: the grants have no author, and the
      // child holds nothing until `user:link-child` gives it a guardian.
      expect(
        sqlite.prepare('SELECT count(*) AS count FROM "GuardianLink"').get(),
      ).toEqual({ count: 0 })
      expect(
        sqlite
          .prepare(
            'SELECT count(*) AS count, count("grantedById") AS authors FROM "PrivilegeGrant"',
          )
          .get(),
      ).toEqual({ count: workshopPrivilegeCodes.length, authors: 0 })
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([])
    } finally {
      sqlite.close()
    }
  })

  it('leaves an empty base empty', async () => {
    const empty = new DatabaseSync(join(folder, 'empty.db'))
    try {
      await apply(empty, () => true)
      expect(
        empty
          .prepare(
            'SELECT (SELECT count(*) FROM "User") + (SELECT count(*) FROM "GuardianLink") + (SELECT count(*) FROM "PrivilegeGrant") AS count',
          )
          .get(),
      ).toEqual({ count: 0 })
    } finally {
      empty.close()
    }
  })
})
