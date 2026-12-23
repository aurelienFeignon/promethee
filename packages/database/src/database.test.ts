import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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
  execFileSync('pnpm', ['db:migrate'], {
    cwd: fileURLToPath(new URL('../../../', import.meta.url)),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  })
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
  it('updates only an existing username', async () => {
    const account = await database.auth.createAccount({
      email: 'before@example.com',
      displayName: 'Mail',
      role: 'LEARNER',
      passwordHash: 'unused',
    })
    expect(
      await database.auth.setAccountEmail(
        account.username,
        'after@example.com',
      ),
    ).toBe(true)
    expect(await database.auth.findAccount('after@example.com')).toMatchObject({
      id: account.id,
    })
    expect(await database.auth.findAccount('before@example.com')).toBeNull()
    expect(
      await database.auth.setAccountEmail('nobody', 'other@example.com'),
    ).toBe(false)
  })
})

describe('attachArtifact', () => {
  async function fixture() {
    const user = await database.auth.createAccount({
      email: `${randomUUID()}@example.com`,
      displayName: 'Attacher',
      role: 'ADMIN',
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
