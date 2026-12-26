import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { MeshCheck } from '@promethee/contracts'
import { PrismaClient } from '../generated/prisma/client.js'
import { createDatabase } from './index'
import { createProjectsRepository } from './projects'

let folder: string
let database: Awaited<ReturnType<typeof createDatabase>>
let raw: PrismaClient

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-database-'))
  const filename = join(folder, 'test.db')
  const url = pathToFileURL(filename).href
  // Template migrated once by vitest.global-setup.ts.
  await copyFile(process.env.PROMETHEE_TEST_DATABASE!, filename)
  database = await createDatabase(url)
  raw = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
})

afterAll(async () => {
  await database?.close()
  await raw?.$disconnect()
  await rm(folder, { recursive: true, force: true })
})

describe('createDatabase', () => {
  it('creates missing parent folders and applies the SQLite settings', async () => {
    const url = pathToFileURL(join(folder, 'nested/deeper/empty.db')).href
    const empty = await createDatabase(url)
    try {
      // The schema is not migrated, so only the connection itself is usable.
      await expect(empty.check()).rejects.toThrow()
    } finally {
      await empty.close()
    }
  })

  it('rejects a path that SQLite cannot open', async () => {
    const directory = join(folder, 'not-a-file')
    await mkdir(directory)
    await expect(
      createDatabase(pathToFileURL(directory).href),
    ).rejects.toThrow()
  })
})

describe('setAccountEmail', () => {
  it('updates only an existing adult', async () => {
    const account = await database.auth.createAccount({
      email: 'before@example.com',
      displayName: 'Mail',
      role: 'PARENT',
      passwordHash: 'unused',
    })
    expect(
      await database.auth.setAccountEmail(
        account.username,
        'after@example.com',
      ),
    ).toBe('updated')
    expect(
      await database.auth.findAccount({ email: 'after@example.com' }),
    ).toMatchObject({
      id: account.id,
    })
    expect(
      await database.auth.findAccount({ email: 'before@example.com' }),
    ).toBeNull()
    expect(
      await database.auth.setAccountEmail('nobody', 'other@example.com'),
    ).toBe('missing')
    // A child has no email.
    const child = await database.auth.createAccount({
      displayName: 'Enfant',
      role: 'CHILD',
      passwordHash: 'unused',
    })
    expect(
      await database.auth.setAccountEmail(child.username, 'kid@example.com'),
    ).toBe('child')
    expect(
      await database.auth.findAccount({ email: 'kid@example.com' }),
    ).toBeNull()
  })
})

describe('birth month', () => {
  const columns = (id: string) =>
    raw.user.findUniqueOrThrow({
      where: { id },
      select: { birthYear: true, birthMonth: true },
    })

  it('stores the year and month of a learner together, never a day', async () => {
    const learner = await database.auth.createAccount({
      email: 'born@example.com',
      displayName: 'Born',
      role: 'CHILD',
      passwordHash: 'unused',
      birth: { year: 2015, month: 6 },
    })
    expect(learner).toMatchObject({ birthYear: 2015, birthMonth: 6 })
    expect(
      await database.auth.setBirthMonth(learner.username, {
        year: 2014,
        month: 12,
      }),
    ).toBe('updated')
    expect(await columns(learner.id)).toEqual({
      birthYear: 2014,
      birthMonth: 12,
    })
    expect(await database.auth.setBirthMonth(learner.username, null)).toBe(
      'updated',
    )
    expect(await columns(learner.id)).toEqual({
      birthYear: null,
      birthMonth: null,
    })
  })

  it('refuses a partial or invalid birth month and an admin birth month', async () => {
    const learner = await database.auth.createAccount({
      email: 'partial@example.com',
      displayName: 'Partial',
      role: 'CHILD',
      passwordHash: 'unused',
      birth: { year: 2015, month: 6 },
    })
    for (const birth of [
      { year: 2015, month: 0 },
      { year: 2015, month: 13 },
      { year: 2015.5, month: 6 },
      { year: 2015, month: Number.NaN },
    ]) {
      await expect(
        database.auth.setBirthMonth(learner.username, birth),
      ).rejects.toThrow(RangeError)
    }
    expect(await columns(learner.id)).toEqual({
      birthYear: 2015,
      birthMonth: 6,
    })
    await expect(
      database.auth.createAccount({
        email: 'admin-born@example.com',
        displayName: 'Admin',
        role: 'PARENT',
        passwordHash: 'unused',
        birth: { year: 1985, month: 3 },
      }),
    ).rejects.toThrow(RangeError)
    expect(
      await database.auth.findAccount({ email: 'admin-born@example.com' }),
    ).toBeNull()
    const admin = await database.auth.createAccount({
      email: 'admin-plain@example.com',
      displayName: 'Admin',
      role: 'PARENT',
      passwordHash: 'unused',
    })
    expect(
      await database.auth.setBirthMonth(admin.username, {
        year: 1985,
        month: 3,
      }),
    ).toBe('not-child')
    expect(await database.auth.setBirthMonth(admin.username, null)).toBe(
      'updated',
    )
    expect(await database.auth.setBirthMonth('nobody', null)).toBe('missing')
  })
})

describe('the verdict kept on a file (T8)', () => {
  it('keeps each verdict of the checks, and none that no longer reads', async () => {
    const user = await database.auth.createAccount({
      email: `${randomUUID()}@example.com`,
      displayName: 'Checker',
      role: 'PARENT',
      passwordHash: 'unused',
    })
    const file = async () =>
      (
        await database.artifacts.create({
          id: randomUUID(),
          filename: 'part.stl',
          size: 134,
          triangles: 1,
          uploadedById: user.id,
        })
      ).id
    const id = await file()
    expect(await database.artifacts.meshCheck(id)).toBeNull()
    expect(await database.artifacts.meshCheck(randomUUID())).toBeNull()
    const checks: MeshCheck[] = [
      { ok: false, code: 'NOT_MANIFOLD', reason: 'NotManifold' },
      { ok: false, code: 'OUT_OF_BED', size: [300, 20, 20.5] },
      { ok: false, code: 'INVALID_STL' },
      { ok: true, triangles: 12, size: [20, 20, 20] },
    ]
    for (const check of checks) {
      await database.artifacts.recordMeshCheck(id, check)
      expect(await database.artifacts.meshCheck(id)).toEqual(check)
    }
    // A long status of `manifold-3d` is cut, so the verdict still reads.
    await database.artifacts.recordMeshCheck(id, {
      ok: false,
      code: 'NOT_MANIFOLD',
      reason: 'x'.repeat(500),
    })
    expect(await database.artifacts.meshCheck(id)).toEqual({
      ok: false,
      code: 'NOT_MANIFOLD',
      reason: 'x'.repeat(200),
    })
    // A row that no longer reads as a verdict: the file is checked again.
    await raw.artifact.update({ where: { id }, data: { meshCheck: 'GONE' } })
    expect(await database.artifacts.meshCheck(id)).toBeNull()
  })
})

describe('attachArtifact', () => {
  async function fixture() {
    const user = await database.auth.createAccount({
      email: `${randomUUID()}@example.com`,
      displayName: 'Attacher',
      role: 'PARENT',
      passwordHash: 'unused',
    })
    const project = await database.projects.create(user.id, {
      title: 'Robot',
      description: '',
    })
    const artifact = await database.artifacts.create({
      id: randomUUID(),
      filename: 'part.stl',
      size: 134,
      triangles: 1,
      uploadedById: user.id,
    })
    return { user, project, artifact }
  }

  /** Simulates a concurrent request: the existence check misses the row. */
  function racing(override: Partial<PrismaClient['projectArtifact']> = {}) {
    let stale = true
    const delegate = new Proxy(raw.projectArtifact, {
      get(target, property) {
        if (property === 'findUnique' && stale) {
          stale = false
          return async () => null
        }
        if (property in override)
          return override[property as keyof typeof override]
        return target[property as keyof typeof target]
      },
    })
    const client = new Proxy(raw, {
      get: (target, property) =>
        property === 'projectArtifact'
          ? delegate
          : target[property as keyof typeof target],
    })
    return createProjectsRepository(client)
  }

  it('returns the attachment created by a concurrent request', async () => {
    const { user, project, artifact } = await fixture()
    const first = await database.projects.attachArtifact(
      project.id,
      artifact.id,
      user.id,
    )
    expect(first).toMatchObject({ created: true })
    const second = await racing().attachArtifact(
      project.id,
      artifact.id,
      user.id,
    )
    expect(second).toEqual({
      attachment: 'attachment' in first ? first.attachment : null,
      created: false,
    })
    expect(
      await raw.projectArtifact.count({ where: { projectId: project.id } }),
    ).toBe(1)
  })

  it('rethrows unique violations when the winner disappeared', async () => {
    const { user, project, artifact } = await fixture()
    await database.projects.attachArtifact(project.id, artifact.id, user.id)
    const repository = racing({
      findUnique: (async () => null) as never,
    })
    await expect(
      repository.attachArtifact(project.id, artifact.id, user.id),
    ).rejects.toMatchObject({ code: 'P2002' })
  })

  it('rethrows other write failures', async () => {
    const { user, project, artifact } = await fixture()
    const failure = new Error('disk full')
    const repository = racing({
      create: (() => Promise.reject(failure)) as never,
    })
    await expect(
      repository.attachArtifact(project.id, artifact.id, user.id),
    ).rejects.toBe(failure)
  })
})
