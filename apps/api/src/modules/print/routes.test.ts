import { randomBytes, randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ToolSet } from 'ai'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  assistantNoticeVersion,
  courseSourceSchema,
  printSlipLesson,
  printSlipLessonPath,
  workshopPrivilegeCodes,
} from '@promethee/contracts'
import type { WorkshopPrivilegeCode } from '@promethee/contracts'
import { courseDigest } from '@promethee/database'
import { createHarness, storeCredential } from '../../test/harness'
import { simulatedModels } from '../../test/agent-models'
import { binaryStl, cubeStl } from '../../test/stl'
import { toActor } from '../access/access'
import type { Actor } from '../access/access'
import { createSealer } from '../keyring/sealing'
import type { MeshChecker } from '../artifacts/mesh-check'
import { toolDisplay, toolRegistry } from '../agent/tools'
import { readRepoJson } from '../../scripts/cli'

type Harness = Awaited<ReturnType<typeof createHarness>>

/**
 * The print slip of T8 (ADR 0006): the checks of T7 run again on a file
 * of the library, the OrcaSlicer lesson first for a child, the journal
 * « who started » that only an adult fills, and `slip_prepare`, which
 * gives a link and starts nothing.
 */
vi.setConfig({ testTimeout: 30_000 })

const password = 'mot de passe du parent'
const parentCode = '735102'
const sealer = createSealer(randomBytes(32))
let harness: Harness
let checked = 0
/** Each check of a mesh, counted, then the real one; `busy` once asked. */
let busy = false

beforeAll(async () => {
  const { createMeshChecker } = await import('../artifacts/mesh-check')
  const real = createMeshChecker()
  const meshChecker: MeshChecker = {
    check: async (stl) => {
      checked++
      if (busy) return 'busy'
      return real.check(stl)
    },
  }
  harness = await createHarness((database, folder) => ({
    curriculum: database.curriculum,
    projects: database.projects,
    inventory: database.inventory,
    materials: database.materials,
    artifacts: {
      directory: join(folder, 'files'),
      repository: database.artifacts,
      meshChecker,
    },
    keyring: {
      repository: database.credentials,
      sealer,
      verify: async () => 'valid' as const,
    },
    agent: {
      repository: database.agent,
      plans: database.plans,
      models: simulatedModels().factory,
      flushMs: 5,
      heartbeatMs: 60_000,
    },
  }))
  const course = await readRepoJson(
    `content/${printSlipLesson.courseSlug}/course.json`,
    courseSourceSchema,
  )
  await harness.database.curriculum.publish(course, courseDigest(course))
})

afterAll(() => harness?.close())

const reconfirm = async (cookie: string) =>
  expect(
    (
      await harness.send('POST', '/auth/reconfirm', {
        cookie,
        payload: { password },
      })
    ).statusCode,
  ).toBe(200)

let counter = 0
/** A parent with its key and code, its child of 12 holding `grants`. */
async function family({
  grants = workshopPrivilegeCodes,
  lessonDone = true,
}: {
  grants?: readonly WorkshopPrivilegeCode[]
  lessonDone?: boolean
} = {}) {
  const parent = await harness.signInWithPassword(password, {
    email: `print-${++counter}@example.com`,
  })
  const credentialId = await storeCredential(
    harness.database,
    sealer,
    parent.id,
    { key: 'sk-ant-FAKE-print-slip-key-0000000000000' },
  )
  const child = await harness.signIn('CHILD', { guardian: parent.id, grants })
  expect(
    (
      await harness.send('PUT', `/children/${child.id}/birth`, {
        cookie: parent.cookie,
        payload: { year: new Date().getUTCFullYear() - 12, month: 1 },
      })
    ).statusCode,
  ).toBe(200)
  await reconfirm(parent.cookie)
  expect(
    (
      await harness.send('PUT', '/me/parent-code', {
        cookie: parent.cookie,
        payload: { code: parentCode },
      })
    ).statusCode,
  ).toBe(200)
  if (lessonDone) await completeLesson(child.id)
  return { parent, child, credentialId }
}
type Family = Awaited<ReturnType<typeof family>>

async function completeLesson(userId: string) {
  const { courseSlug, moduleSlug, lessonSlug } = printSlipLesson
  const lesson = await harness.database.curriculum.findPublishedLessonId(
    courseSlug,
    moduleSlug,
    lessonSlug,
    new Date(),
  )
  await harness.database.curriculum.completeLesson(userId, lesson!.id)
}

/** A file of the library, stored with `stl` as its bytes. */
async function stored(
  ownerId: string,
  stl: Buffer = cubeStl(20),
  filename = 'support.stl',
) {
  const id = randomUUID()
  const directory = join(harness.folder, 'files')
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, id), stl)
  await harness.database.artifacts.create({
    id,
    filename,
    size: stl.length,
    triangles: stl.readUInt32LE(80),
    uploadedById: ownerId,
  })
  return id
}

const slip = (id: string, cookie: string) =>
  harness.send('GET', `/artifacts/${id}/print-slip`, { cookie })
const launch = (id: string, cookie: string, payload: object) =>
  harness.send('POST', `/artifacts/${id}/print-launches`, {
    cookie,
    payload: { launched: true, ...payload },
  })

describe('the print slip of a file', () => {
  it('checks the file again, once, and gives its slip', async () => {
    const people = await family()
    const id = await stored(people.parent.id)
    const before = checked
    const first = await slip(id, people.child.cookie)
    expect(first.statusCode).toBe(200)
    expect(first.json()).toEqual({
      artifact: expect.objectContaining({ id, filename: 'support.stl' }),
      check: { ok: true, triangles: 12, size: [20, 20, 20] },
    })
    // A file never changes: its verdict is kept.
    expect((await slip(id, people.parent.cookie)).statusCode).toBe(200)
    expect(checked).toBe(before + 1)
  })

  it('says why a file has no slip: open mesh, out of the plate, busy', async () => {
    const people = await family()
    const open = await stored(
      people.parent.id,
      binaryStl([[0, 0, 0, 1, 0, 0, 0, 1, 0]]),
    )
    expect((await slip(open, people.parent.cookie)).json()).toMatchObject({
      check: { ok: false, code: 'NOT_MANIFOLD' },
    })
    const big = await stored(people.parent.id, cubeStl(300))
    expect((await slip(big, people.parent.cookie)).json()).toMatchObject({
      check: { ok: false, code: 'OUT_OF_BED', size: [300, 300, 300] },
    })
    busy = true
    try {
      const later = await stored(people.parent.id)
      const refused = await slip(later, people.parent.cookie)
      expect(refused.statusCode).toBe(503)
      expect(refused.json()).toEqual({ error: { code: 'MESH_CHECK_BUSY' } })
    } finally {
      busy = false
    }
  })

  it('answers 404 for a file absent from the library or from the disk', async () => {
    const people = await family()
    expect((await slip(randomUUID(), people.parent.cookie)).statusCode).toBe(
      404,
    )
    const id = randomUUID()
    await harness.database.artifacts.create({
      id,
      filename: 'perdu.stl',
      size: 684,
      triangles: 12,
      uploadedById: people.parent.id,
    })
    expect((await slip(id, people.parent.cookie)).statusCode).toBe(404)
    // A file that cannot be read is an error, never a slip.
    const unreadable = randomUUID()
    await mkdir(join(harness.folder, 'files', unreadable), { recursive: true })
    await harness.database.artifacts.create({
      id: unreadable,
      filename: 'dossier.stl',
      size: 684,
      triangles: 12,
      uploadedById: people.parent.id,
    })
    expect((await slip(unreadable, people.parent.cookie)).statusCode).toBe(500)
  })

  it('asks the OrcaSlicer lesson of a child first, never of an adult', async () => {
    const people = await family({ lessonDone: false })
    const id = await stored(people.parent.id)
    const refused = await slip(id, people.child.cookie)
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({
      error: { code: 'LESSON_REQUIRED', params: { ...printSlipLesson } },
    })
    expect((await slip(id, people.parent.cookie)).statusCode).toBe(200)
    await completeLesson(people.child.id)
    expect((await slip(id, people.child.cookie)).statusCode).toBe(200)
  })

  it('needs the right to read the library', async () => {
    const people = await family({
      grants: workshopPrivilegeCodes.filter((code) => code !== 'library.read'),
    })
    const id = await stored(people.parent.id)
    expect((await slip(id, people.child.cookie)).statusCode).toBe(403)
  })
})

describe('the journal « who started »', () => {
  it('takes the parent code on the child’s account, never the child’s word', async () => {
    const people = await family()
    const id = await stored(people.parent.id, cubeStl(20), 'boite.stl')
    expect((await launch(id, people.child.cookie, {})).json()).toEqual({
      error: { code: 'PARENT_CODE_REQUIRED' },
    })
    expect(
      (await launch(id, people.child.cookie, { parentCode: '000000' })).json(),
    ).toEqual({ error: { code: 'PARENT_CODE_INVALID' } })
    // The child cannot name another child, nor itself as an adult.
    expect(
      (
        await launch(id, people.child.cookie, {
          parentCode,
          childId: randomUUID(),
        })
      ).statusCode,
    ).toBe(400)
    const noted = await launch(id, people.child.cookie, {
      parentCode,
      childId: people.child.id,
    })
    expect(noted.statusCode).toBe(201)
    expect(noted.json()).toEqual({
      id: expect.any(String),
      filename: 'boite.stl',
      adult: people.parent.displayName,
      at: expect.any(String),
    })
    // The child and its parents read the same entry.
    const mine = await harness.send('GET', '/me/print-launches?page=1', {
      cookie: people.child.cookie,
    })
    expect(mine.json()).toEqual({ entries: [noted.json()], hasMore: false })
    const theirs = await harness.send(
      'GET',
      `/children/${people.child.id}/print-launches?page=1`,
      { cookie: people.parent.cookie },
    )
    expect(theirs.json()).toEqual(mine.json())
  })

  it('takes a tick of an adult for one of its children only', async () => {
    const people = await family()
    const id = await stored(people.parent.id)
    expect((await launch(id, people.parent.cookie, {})).statusCode).toBe(400)
    expect(
      (
        await launch(id, people.parent.cookie, {
          childId: people.child.id,
          parentCode,
        })
      ).statusCode,
    ).toBe(400)
    const stranger = await harness.signIn('CHILD')
    expect(
      (await launch(id, people.parent.cookie, { childId: stranger.id }))
        .statusCode,
    ).toBe(403)
    expect(
      (await launch(id, people.parent.cookie, { childId: people.child.id }))
        .statusCode,
    ).toBe(201)
    expect(
      (await launch(randomUUID(), people.parent.cookie, {})).statusCode,
    ).toBe(404)
    // Another parent does not read the journal of this child.
    const other = await harness.signIn('PARENT', { operator: false })
    expect(
      (
        await harness.send(
          'GET',
          `/children/${people.child.id}/print-launches?page=1`,
          { cookie: other.cookie },
        )
      ).statusCode,
    ).toBe(403)
  })

  it('asks the lesson of a child before a note too', async () => {
    const people = await family({ lessonDone: false })
    const id = await stored(people.parent.id)
    const refused = await launch(id, people.child.cookie, { parentCode })
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toMatchObject({
      error: { code: 'LESSON_REQUIRED' },
    })
  })

  it('makes a child wait after five wrong codes', async () => {
    const people = await family()
    const id = await stored(people.parent.id)
    for (let attempt = 0; attempt < 5; attempt++)
      expect(
        (await launch(id, people.child.cookie, { parentCode: '000000' }))
          .statusCode,
      ).toBe(400)
    const blocked = await launch(id, people.child.cookie, { parentCode })
    expect(blocked.statusCode).toBe(429)
    expect(blocked.headers['retry-after']).toBeDefined()
  })
})

const grant = (people: Family, body: object) =>
  harness.send('PUT', `/children/${people.child.id}/assistant`, {
    cookie: people.parent.cookie,
    payload: {
      credentialId: people.credentialId,
      mode: 'AUTONOMOUS',
      tier: 2,
      noticeVersion: assistantNoticeVersion,
      consent: true,
      ...body,
    },
  })

const assistantOf = async (people: Family) =>
  (await harness.send('GET', '/children', { cookie: people.parent.cookie }))
    .json<{ id: string; assistant: { print?: boolean } | null }[]>()
    .find(({ id }) => id === people.child.id)!.assistant

/** The family's child, its assistant opened with the print slip. */
async function opened(options?: Parameters<typeof family>[0]) {
  const people = await family(options)
  await reconfirm(people.parent.cookie)
  expect((await grant(people, { print: true })).statusCode).toBe(200)
  expect(
    (
      await harness.send('POST', '/me/assistant/assent', {
        cookie: people.child.cookie,
        payload: { noticeVersion: assistantNoticeVersion },
      })
    ).statusCode,
  ).toBe(204)
  return people
}

const actorOf = async (username: string | null) =>
  toActor((await harness.database.auth.findAccount({ username: username! }))!)

const registry = (actor: Actor, withLibrary = true) =>
  toolRegistry(actor, {
    sources: {
      curriculum: harness.database.curriculum,
      inventory: harness.database.inventory,
      projects: harness.database.projects,
      materials: harness.database.materials,
      ...(withLibrary && { artifacts: harness.database.artifacts }),
    },
    locale: 'fr',
    readActor: async () => actor,
    log: { warn: vi.fn() },
    conversationId: randomUUID(),
  })

const run = (tools: ToolSet, input: unknown) =>
  tools.slip_prepare!.execute!(
    input as never,
    { toolCallId: randomUUID(), messages: [], context: undefined } as never,
  ) as Promise<Record<string, unknown>>

describe('the grant of the print slip', () => {
  it('opens it over tier 2 with the child’s library, and closes it with it', async () => {
    const people = await opened()
    expect(await assistantOf(people)).toMatchObject({ print: true })
    await reconfirm(people.parent.cookie)
    expect((await grant(people, { tier: 1, print: true })).statusCode).toBe(400)
    expect((await grant(people, { print: false })).statusCode).toBe(200)
    expect(await assistantOf(people)).toMatchObject({ print: false })
    expect((await grant(people, { print: true })).statusCode).toBe(200)
    // The library revoked, the slip closes with it.
    expect(
      (
        await harness.send('PATCH', `/children/${people.child.id}/privileges`, {
          cookie: people.parent.cookie,
          payload: { grant: [], revoke: ['library.read'] },
        })
      ).statusCode,
    ).toBe(200)
    expect(await assistantOf(people)).toMatchObject({ print: false })
    const tools = registry(await actorOf(people.child.username))
    expect(Object.keys(tools)).not.toContain('slip_prepare')
    // Without the library, the grant is refused, not trimmed.
    const refused = await grant(people, { print: true })
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({ error: { code: 'LIBRARY_REQUIRED' } })
  })
})

describe('the tool slip_prepare', () => {
  it('lists the files, then gives the link of a slip, starting nothing', async () => {
    const people = await opened()
    const id = await stored(people.parent.id, cubeStl(20), 'mon-support.stl')
    const tools = registry(await actorOf(people.child.username))
    const list = await run(tools, {})
    expect(list).toMatchObject({
      files: expect.arrayContaining([
        expect.objectContaining({
          artifactId: id,
          filename: { source: 'artifact.filename', text: 'mon-support.stl' },
        }),
      ]),
      hasMore: expect.any(Boolean),
    })
    expect(toolDisplay('slip_prepare', 'ok', list)).toBeUndefined()
    const result = await run(tools, { artifactId: id })
    expect(result).toEqual({
      artifactId: id,
      filename: expect.objectContaining({ source: 'artifact.filename' }),
      status: 'to-be-read-with-the-adult',
      path: `/library/${id}/print`,
    })
    expect(toolDisplay('slip_prepare', 'ok', result)).toEqual({
      print: { lessonRequired: false, path: `/library/${id}/print` },
    })
    expect(await run(tools, { artifactId: randomUUID() })).toEqual({
      error: { code: 'NOT_FOUND' },
    })
    expect(
      toolDisplay('slip_prepare', 'ok', { error: { code: 'NOT_FOUND' } }),
    ).toBeUndefined()
  })

  it('sends a child to the lesson first', async () => {
    const people = await opened({ lessonDone: false })
    const tools = registry(await actorOf(people.child.username))
    const result = await run(tools, { artifactId: randomUUID() })
    expect(result).toEqual({
      code: 'LESSON_REQUIRED',
      status: 'learn-the-lesson-first',
      lesson: { ...printSlipLesson, path: printSlipLessonPath },
    })
    expect(toolDisplay('slip_prepare', 'ok', result)).toEqual({
      print: { lessonRequired: true, path: printSlipLessonPath },
    })
  })

  it('is absent without the library', async () => {
    const people = await opened()
    const actor = await actorOf(people.child.username)
    expect(Object.keys(registry(actor, false))).not.toContain('slip_prepare')
  })
})
