import { randomUUID } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  boardVersion,
  createDatabase,
  decidedProposalRetentionMs,
  pendingProposalRetentionMs,
} from './index'

/**
 * The migration of the plans (ADR 0006, T6) on a base with a project and
 * a task as before it, then the repository of the proposals.
 */
const migrations = join(import.meta.dirname, '../prisma/migrations')
const target = '20261230120000_agent_plans'

let folder: string
let database: Awaited<ReturnType<typeof createDatabase>>
const ids = { papa: randomUUID(), project: randomUUID(), task: randomUUID() }

async function apply(sqlite: DatabaseSync, filter: (name: string) => boolean) {
  const names = (await readdir(migrations))
    .filter((name) => !name.endsWith('.toml') && filter(name))
    .sort()
  for (const name of names)
    sqlite.exec(await readFile(join(migrations, name, 'migration.sql'), 'utf8'))
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-plans-db-'))
  const filename = join(folder, 'production.db')
  const sqlite = new DatabaseSync(filename)
  try {
    await apply(sqlite, (name) => name < target)
    sqlite
      .prepare(
        'INSERT INTO "User" (id, username, email, displayName, passwordHash, role, status, isOperator, householdId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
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
    sqlite
      .prepare(
        'INSERT INTO "Project" (id, title, description, "createdById") VALUES (?, ?, ?, ?)',
      )
      .run(ids.project, 'Veilleuse', '', ids.papa)
    sqlite
      .prepare(
        'INSERT INTO "ProjectTask" (id, "projectId", title) VALUES (?, ?, ?)',
      )
      .run(ids.task, ids.project, 'Souder la LED')
    await apply(sqlite, (name) => name >= target)
  } finally {
    sqlite.close()
  }
  database = await createDatabase(pathToFileURL(filename).href)
})

afterAll(async () => {
  await database?.close()
  await rm(folder, { recursive: true, force: true })
})

const propose = async (now: Date, version?: string) => {
  const board = await database.plans.board(ids.project)
  const created = await database.plans.create(
    {
      id: randomUUID(),
      projectId: ids.project,
      authorId: ids.papa,
      conversationId: null,
      boardVersion: version ?? boardVersion(board!.tasks),
      steps: '[]',
      now,
    },
    100,
  )
  if (created.result !== 'CREATED') throw new Error('Not created')
  return created.id
}

const pending = async () =>
  (await database.plans.listPending(ids.project)).length

const planned = (title: string) => ({
  id: randomUUID(),
  title,
  description: null,
  phase: 'Préparer',
  position: 1,
  lessonId: null,
  mode: 'SOLO' as const,
})

describe('plans of projects', () => {
  it('keeps the tasks of before, with the most careful mode', async () => {
    expect(await database.projects.listTasks(ids.project)).toEqual([
      expect.objectContaining({
        id: ids.task,
        mode: 'WITH_ADULT',
        description: null,
        phase: null,
        position: null,
        lessonId: null,
      }),
    ])
  })

  it('fingerprints a board by its tasks and their positions, in any order', () => {
    const a = { id: 'a', position: 1 }
    const b = { id: 'b', position: null }
    expect(boardVersion([a, b])).toBe(boardVersion([b, a]))
    expect(boardVersion([a, b])).not.toBe(
      boardVersion([a, { ...b, position: 3 }]),
    )
    expect(boardVersion([a])).not.toBe(boardVersion([a, b]))
    expect(boardVersion([])).toHaveLength(32)
  })

  it('keeps an author under its limit of proposals waiting', async () => {
    const proposal = (authorId: string) => ({
      id: randomUUID(),
      projectId: ids.project,
      authorId,
      conversationId: null,
      boardVersion: 'board',
      steps: '[]',
      now: new Date(),
    })
    const first = await database.plans.create(proposal(ids.papa), 1)
    expect(first).toMatchObject({ result: 'CREATED' })
    expect(await database.plans.create(proposal(ids.papa), 1)).toEqual({
      result: 'LIMIT',
    })
    if (first.result === 'CREATED')
      await database.plans.decide({
        id: first.id,
        projectId: ids.project,
        tasks: [],
        steps: '[]',
        decidedById: ids.papa,
        confirmedById: null,
        now: new Date(),
      })
  })

  it('creates the tasks once, on the board it was proposed on', async () => {
    const now = new Date()
    const id = await propose(now)
    expect(await pending()).toBe(1)
    expect(await database.plans.listPending(ids.project)).toEqual([
      expect.objectContaining({
        id,
        status: 'PENDING',
        author: expect.any(Object),
      }),
    ])
    const decided = await database.plans.decide({
      id,
      projectId: ids.project,
      tasks: [planned('Dessiner')],
      steps: '["decided"]',
      decidedById: ids.papa,
      confirmedById: null,
      now,
    })
    expect(decided).toMatchObject({
      result: 'DECIDED',
      created: [
        { title: 'Dessiner', mode: 'SOLO', phase: 'Préparer', version: 1 },
      ],
    })
    expect(await database.plans.find(id, ids.project)).toMatchObject({
      status: 'DECIDED',
      steps: '["decided"]',
    })
    expect(await database.plans.find(id, randomUUID())).toBeNull()
    // Decided: it waits no more.
    expect(
      await database.plans.decide({
        id,
        projectId: ids.project,
        tasks: [],
        steps: '[]',
        decidedById: ids.papa,
        confirmedById: null,
        now,
      }),
    ).toEqual({ result: 'CLOSED' })
    expect(await pending()).toBe(0)
  })

  it('refuses a board that moved, unless every step is refused', async () => {
    const now = new Date()
    const id = await propose(now, 'old-board')
    const before = await database.projects.listTasks(ids.project)
    expect(
      await database.plans.decide({
        id,
        projectId: ids.project,
        tasks: [planned('Imprimer')],
        steps: '[]',
        decidedById: ids.papa,
        confirmedById: null,
        now,
      }),
    ).toEqual({ result: 'CONFLICT' })
    expect(await database.projects.listTasks(ids.project)).toEqual(before)
    expect(
      await database.plans.decide({
        id,
        projectId: ids.project,
        tasks: [],
        steps: '[]',
        decidedById: ids.papa,
        confirmedById: null,
        now,
      }),
    ).toEqual({ result: 'DECIDED', created: [] })
  })

  it('purges the proposals waiting after 30 days and the decided after a year', async () => {
    const now = new Date()
    const old = new Date(now.getTime() - pendingProposalRetentionMs - 1000)
    const ancient = new Date(now.getTime() - decidedProposalRetentionMs - 1000)
    const waiting = await propose(old)
    const recent = await propose(now)
    const decided = await propose(ancient)
    await database.plans.decide({
      id: decided,
      projectId: ids.project,
      tasks: [],
      steps: '[]',
      decidedById: ids.papa,
      confirmedById: null,
      now: ancient,
    })
    // The decided ones of the tests above are recent: they stay.
    expect(await database.plans.purge(now)).toEqual({ proposals: 2 })
    expect(await database.plans.find(waiting, ids.project)).toBeNull()
    expect(await database.plans.find(decided, ids.project)).toBeNull()
    expect(await database.plans.find(recent, ids.project)).not.toBeNull()
  })
})
