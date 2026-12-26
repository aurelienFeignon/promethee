import { createHash, randomUUID } from 'node:crypto'
import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase } from './index'
import { journalRetentionMs, pendingRetentionMs } from './accounts'

let folder: string
let database: Awaited<ReturnType<typeof createDatabase>>
const household = randomUUID()

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-accounts-'))
  const filename = join(folder, 'test.db')
  await copyFile(process.env.PROMETHEE_TEST_DATABASE!, filename)
  database = await createDatabase(pathToFileURL(filename).href)
})

afterAll(async () => {
  await database?.close()
  await rm(folder, { recursive: true, force: true })
})

const hash = (code: string) => createHash('sha256').update(code).digest('hex')

async function adult(email = `${randomUUID()}@example.com`) {
  return database.auth.createAccount({
    email,
    displayName: 'Adult',
    role: 'PARENT',
    passwordHash: 'unused',
    householdId: household,
  })
}

async function child(guardianId: string) {
  const username = `c-${randomUUID().slice(0, 8)}`
  await database.accounts.createActive(
    { role: 'CHILD', username, guardianId, birth: null, grants: [] },
    { displayName: 'Child', passwordHash: 'unused', householdId: household },
    new Date(),
  )
  return (await database.auth.findAccount({ username }))!
}

describe('accounts repository', () => {
  it('journals a change of mode and refuses a third guardian', async () => {
    const [first, second, third] = [await adult(), await adult(), await adult()]
    const kid = await child(first.id)
    const now = new Date()
    expect(
      await database.accounts.changePrivileges(
        kid.id,
        first.id,
        { grant: [{ code: 'courses.read', mode: 'WITH_ADULT' }], revoke: [] },
        now,
      ),
    ).toEqual({ result: 'saved' })
    await database.accounts.changePrivileges(
      kid.id,
      first.id,
      { grant: [{ code: 'courses.read', mode: 'AUTONOMOUS' }], revoke: [] },
      now,
    )
    // The same grant again writes nothing.
    await database.accounts.changePrivileges(
      kid.id,
      first.id,
      { grant: [{ code: 'courses.read', mode: 'AUTONOMOUS' }], revoke: [] },
      now,
    )
    // Granted again in the same batch, a revoked code stays.
    expect(
      await database.accounts.changePrivileges(
        kid.id,
        first.id,
        {
          grant: [{ code: 'courses.read', mode: 'AUTONOMOUS' }],
          revoke: ['courses.read'],
        },
        now,
      ),
    ).toEqual({ result: 'saved' })
    // Revoking a code never held writes nothing either.
    await database.accounts.changePrivileges(
      kid.id,
      first.id,
      { grant: [], revoke: ['library.read'] },
      now,
    )
    expect(
      (await database.accounts.journal(kid.id, 0, 10)).map(({ type }) => type),
    ).toEqual(expect.arrayContaining(['GRANTED', 'CHANGED']))
    expect(await database.accounts.journal(kid.id, 0, 10)).toHaveLength(2)

    const invite = async (inviter: string, code: string) =>
      database.accounts.openGuardianInvitation(
        kid.id,
        inviter,
        hash(code),
        new Date(Date.now() + 60_000),
      )
    expect(await invite(first.id, 'second')).toBe(true)
    // A new code of the same guardian ends its previous one.
    expect(await invite(first.id, 'third')).toBe(true)
    // An invitation still open when the second guardian joins.
    expect(await invite(third.id, 'extra')).toBe(true)
    expect(
      await database.accounts.claim(second.id, hash('second'), new Date()),
    ).toEqual({ result: 'invalid' })
    expect(
      await database.accounts.claim(second.id, hash('third'), new Date()),
    ).toEqual({ result: 'joined', childId: kid.id })
    expect(
      await database.accounts.claim(third.id, hash('extra'), new Date()),
    ).toEqual({ result: 'limit' })
    expect(await invite(second.id, 'late')).toBe(false)
    expect(await database.accounts.listChildIds(third.id)).toEqual([])
    // A child already claimed is not claimed again by its own code.
    expect(
      await database.accounts.openChildInvitation(
        kid.id,
        hash('own'),
        new Date(Date.now() + 60_000),
      ),
    ).toBe(false)
  })

  it('journals a refused use at most once an hour', async () => {
    const kid = await child((await adult()).id)
    const now = new Date()
    await database.accounts.recordDenied(kid.id, 'inventory.read', now)
    await database.accounts.recordDenied(kid.id, 'inventory.read', now)
    await database.accounts.recordDenied(
      kid.id,
      'inventory.read',
      new Date(now.getTime() + 60 * 60 * 1000 + 1),
    )
    expect(await database.accounts.journal(kid.id, 0, 10)).toHaveLength(2)
  })

  it('reads the last refusal from the journal after a restart', async () => {
    const kid = await child((await adult()).id)
    const now = new Date()
    await database.accounts.recordDenied(kid.id, 'projects.read', now)
    const restarted = await createDatabase(
      pathToFileURL(join(folder, 'test.db')).href,
    )
    try {
      await restarted.accounts.recordDenied(kid.id, 'projects.read', now)
      await restarted.accounts.recordDenied(kid.id, 'projects.read', now)
      expect(await restarted.accounts.journal(kid.id, 0, 10)).toHaveLength(1)
      // Past a thousand refusals kept, the ones over an hour old give way.
      const old = new Date(now.getTime() - 2 * 60 * 60 * 1000)
      for (let index = 0; index < 1000; index++)
        await restarted.accounts.recordDenied(kid.id, `old.${index}`, old)
      await restarted.accounts.recordDenied(kid.id, 'old.0', now)
      expect(await restarted.accounts.journal(kid.id, 0, 2000)).toHaveLength(
        1002,
      )
    } finally {
      await restarted.close()
    }
  }, 30_000)

  it('links a child, names the operator and lists the households (CLI)', async () => {
    const first = await adult('cli-first@example.com')
    const [second, third] = [await adult(), await adult()]
    const kid = await child(first.id)
    const now = new Date()
    expect(await database.accounts.linkChild('nobody', first.id, now)).toBe(
      'missing-child',
    )
    expect(await database.accounts.linkChild(kid.username!, kid.id, now)).toBe(
      'missing-guardian',
    )
    expect(
      await database.accounts.linkChild(kid.username!, first.id, now),
    ).toBe('already-linked')
    expect(
      await database.accounts.linkChild(kid.username!, second.id, now),
    ).toBe('linked')
    expect(
      await database.accounts.linkChild(kid.username!, third.id, now),
    ).toBe('limit')
    expect(await database.accounts.listChildIds(second.id)).toEqual([kid.id])

    expect(await database.accounts.setOperator(kid.id)).toBe(false)
    expect(await database.accounts.setOperator(first.id)).toBe(true)
    expect(await database.accounts.setOperator(second.id)).toBe(true)
    expect(await database.accounts.findOperator()).toEqual({
      id: second.id,
      householdId: household,
    })
    expect(await database.accounts.findAdult('cli-first@example.com')).toEqual({
      id: first.id,
      householdId: household,
    })
    expect(await database.accounts.findAdult('nobody@example.com')).toBeNull()
    expect(await database.accounts.listHouseholds()).toContain(household)
  })

  it('refuses a taken identifier at sign-up and from the CLI', async () => {
    const fields = { displayName: 'Taken', passwordHash: 'unused' }
    const email = `${randomUUID()}@example.com`
    expect(
      await database.accounts.signUp(
        { role: 'PARENT', email },
        fields,
        new Date(),
      ),
    ).not.toBeNull()
    expect(
      await database.accounts.signUp(
        { role: 'PARENT', email },
        fields,
        new Date(),
      ),
    ).toBeNull()
    expect(
      await database.accounts.createActive(
        { role: 'PARENT', email, operator: false },
        { ...fields, householdId: household },
        new Date(),
      ),
    ).toBeNull()
    await expect(
      database.accounts.signUp(
        { role: 'CHILD', username: 'x', birth: { year: 2015, month: 13 } },
        fields,
        new Date(),
      ),
    ).rejects.toThrow(RangeError)
  })

  it('purges pending accounts after 30 days, expired codes and the old journal', async () => {
    const now = new Date()
    const fields = { displayName: 'Pending', passwordHash: 'unused' }
    const pending = await database.accounts.signUp(
      {
        role: 'CHILD',
        username: `p-${randomUUID().slice(0, 8)}`,
        birth: { year: 2015, month: 1 },
      },
      fields,
      now,
    )
    await database.accounts.openChildInvitation(
      pending!.id,
      hash(randomUUID()),
      new Date(now.getTime() + 7 * 86_400_000),
    )
    // Signed in on its waiting page: its session goes with it.
    const session = hash(randomUUID())
    await database.auth.createSession(
      pending!.id,
      session,
      new Date(now.getTime() + 2 * pendingRetentionMs),
      now,
    )
    const guardian = await adult()
    const kid = await child(guardian.id)
    await database.accounts.recordDenied(kid.id, 'courses.read', now)

    const soon = await database.accounts.purge(
      new Date(now.getTime() + pendingRetentionMs - 1000),
    )
    expect(soon.accounts).toBe(0)
    expect(soon.invitations).toBeGreaterThanOrEqual(1)
    const later = await database.accounts.purge(
      new Date(now.getTime() + pendingRetentionMs),
    )
    expect(later.accounts).toBeGreaterThanOrEqual(1)
    expect(
      await database.auth.findAccount({ username: pending!.username }),
    ).toBeNull()
    expect(
      await database.auth.findProfile(
        session,
        new Date(now.getTime() + pendingRetentionMs),
      ),
    ).toBeNull()
    // Approved accounts and their journal of the year stay.
    expect(
      await database.auth.findAccount({ username: kid.username }),
    ).not.toBeNull()
    expect(await database.accounts.journal(kid.id, 0, 10)).toHaveLength(1)
    // The prints started are kept as long (T8).
    const file = await database.artifacts.create({
      id: randomUUID(),
      filename: 'cube.stl',
      size: 684,
      triangles: 12,
      uploadedById: guardian.id,
    })
    await database.accounts.recordPrintLaunch(
      {
        childId: kid.id,
        adultId: guardian.id,
        artifactId: file.id,
        filename: file.filename,
      },
      now,
    )
    expect(await database.accounts.printLaunches(kid.id, 0, 10)).toEqual([
      {
        id: expect.any(String),
        filename: 'cube.stl',
        createdAt: now,
        adult: { displayName: 'Adult' },
      },
    ])
    const year = await database.accounts.purge(
      new Date(now.getTime() + journalRetentionMs),
    )
    expect(year.events).toBeGreaterThanOrEqual(1)
    expect(year.prints).toBeGreaterThanOrEqual(1)
    expect(await database.accounts.journal(kid.id, 0, 10)).toHaveLength(0)
    expect(await database.accounts.printLaunches(kid.id, 0, 10)).toHaveLength(0)
  })
})
