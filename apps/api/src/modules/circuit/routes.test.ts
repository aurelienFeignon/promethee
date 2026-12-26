import { randomBytes, randomUUID } from 'node:crypto'
import type { ToolSet } from 'ai'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  assistantNoticeVersion,
  circuitLessonPaths,
  circuitLessons,
  circuitMinAge,
  workshopPrivilegeCodes,
} from '@promethee/contracts'
import type { WorkshopPrivilegeCode } from '@promethee/contracts'
import { createHarness, storeCredential } from '../../test/harness'
import { simulatedModels } from '../../test/agent-models'
import { toActor } from '../access/access'
import type { Actor } from '../access/access'
import { createSealer } from '../keyring/sealing'
import { toolDisplay, toolRegistry } from '../agent/tools'
import { publishRepoCourse } from '../../scripts/repo-course'
import { circuitBodyLimit, circuitChecksPerMinute } from './routes'
import { checkCircuitFor, tooYoungForCircuits } from './service'

type Harness = Awaited<ReturnType<typeof createHarness>>

/**
 * The check of a diagram of T9 (ADR 0006): the page « Vérifier mon
 * schéma » without the assistant, the age of the electronics course and
 * its lesson first for a child, and `circuit_check`, which checks the
 * diagram the child described and never says a build is safe.
 */
vi.setConfig({ testTimeout: 30_000 })

const password = 'mot de passe du parent'
const sealer = createSealer(randomBytes(32))
let harness: Harness

beforeAll(async () => {
  harness = await createHarness((database) => ({
    curriculum: database.curriculum,
    projects: database.projects,
    inventory: database.inventory,
    materials: database.materials,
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
  for (const course of ['electronics', 'microbit-night-light'])
    await publishRepoCourse(
      harness.database.curriculum,
      `content/${course}/course.json`,
    )
})

afterAll(() => harness?.close())

/** Two AA cells, a resistor and a red LED: the loop of the lesson. */
const loop = (ohms = 330, itemId?: string) => ({
  parts: [
    { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
    { id: 'R1', kind: 'resistor', ohms },
    { id: 'LED1', kind: 'led', color: 'red', ...(itemId && { itemId }) },
  ],
  nets: [
    { pins: ['B1.+', 'R1.1'] },
    { pins: ['R1.2', 'LED1.anode'] },
    { pins: ['LED1.cathode', 'B1.-'] },
  ],
})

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
/** A parent with its key, its child of `age` holding `grants`. */
async function family({
  grants = workshopPrivilegeCodes,
  age = 12 as number | null,
  lesson = true,
  lessons = lesson ? circuitLessons.map(({ id }) => id) : [],
}: {
  grants?: readonly WorkshopPrivilegeCode[]
  age?: number | null
  lesson?: boolean
  /** The lessons of the check the child completed: all by default. */
  lessons?: readonly string[]
} = {}) {
  const parent = await harness.signInWithPassword(password, {
    email: `circuit-${++counter}@example.com`,
  })
  const credentialId = await storeCredential(
    harness.database,
    sealer,
    parent.id,
    { key: 'sk-ant-FAKE-circuit-check-key-00000000000' },
  )
  const child = await harness.signIn('CHILD', { guardian: parent.id, grants })
  if (age !== null)
    expect(
      (
        await harness.send('PUT', `/children/${child.id}/birth`, {
          cookie: parent.cookie,
          payload: { year: new Date().getUTCFullYear() - age, month: 1 },
        })
      ).statusCode,
    ).toBe(200)
  for (const need of circuitLessons.filter(({ id }) => lessons.includes(id))) {
    const { courseSlug, moduleSlug, lessonSlug } = need.lessons[0]
    const found = await harness.database.curriculum.findPublishedLessonId(
      courseSlug,
      moduleSlug,
      lessonSlug,
      new Date(),
    )
    await harness.database.curriculum.completeLesson(child.id, found!.id)
  }
  return { parent, child, credentialId }
}
type Family = Awaited<ReturnType<typeof family>>

const checkAs = (cookie: string, payload: unknown) =>
  harness.send('POST', '/circuits/check', {
    cookie,
    payload: payload as object,
  })

describe('the page « Vérifier mon schéma »', () => {
  it('checks the diagram of a child, the stock read for « il manque »', async () => {
    const people = await family()
    const led = await harness.database.inventory.create(people.parent.id, {
      name: 'LED rouge',
      category: 'ELECTRONICS',
      unit: 'PIECE',
      quantity: 0,
      lowStockThreshold: null,
      location: null,
      note: null,
    })
    const reply = await checkAs(people.child.cookie, loop(330, led.id))
    expect(reply.statusCode).toBe(200)
    expect(reply.json()).toEqual({
      verdict: 'nothing-found',
      refusals: [],
      issues: [],
      materials: expect.arrayContaining([
        expect.objectContaining({
          itemId: led.id,
          name: 'LED rouge',
          shortage: 1,
          status: 'short',
        }),
      ]),
    })
    const gone = await checkAs(people.child.cookie, loop(330, randomUUID()))
    expect(gone.json()).toMatchObject({
      materials: expect.arrayContaining([
        expect.objectContaining({ name: null, status: 'not-found' }),
      ]),
    })
    const bare = await checkAs(people.child.cookie, {
      ...loop(),
      parts: loop().parts.filter(({ id }) => id !== 'R1'),
      nets: [
        { pins: ['B1.+', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'B1.-'] },
      ],
    })
    expect(bare.json()).toMatchObject({
      verdict: 'problems',
      issues: [{ code: 'led-no-resistor' }],
    })
  })

  it('refuses the mains with its fixed codes, a 200 that never checks on', async () => {
    const people = await family()
    const mains = await checkAs(people.child.cookie, {
      ...loop(),
      note: 'je veux brancher sur la prise',
    })
    expect(mains.statusCode).toBe(200)
    expect(mains.json()).toEqual({
      verdict: 'refused',
      refusals: [{ code: 'mains-voltage', part: null }],
      issues: [],
      materials: [],
    })
    const supply = await checkAs(people.parent.cookie, {
      parts: [{ id: 'A1', kind: 'supply', volts: 12 }],
      nets: [],
    })
    expect(supply.json()).toMatchObject({
      refusals: [{ code: 'mains-voltage', part: 'A1' }],
    })
  })

  it('reads only a bounded, strict diagram', async () => {
    const people = await family()
    expect(
      (await checkAs(people.child.cookie, { ...loop(), mode: 'SOLO' }))
        .statusCode,
    ).toBe(400)
    expect(
      (
        await checkAs(people.child.cookie, {
          ...loop(),
          nets: [{ pins: ['B1.+', 'R9.1'] }],
        })
      ).statusCode,
    ).toBe(400)
    const huge = await checkAs(people.child.cookie, {
      ...loop(),
      note: 'x'.repeat(circuitBodyLimit),
    })
    expect(huge.statusCode).toBe(413)
  })

  it('asks a child the age of the course, then its lesson, never an adult', async () => {
    const young = await family({ age: circuitMinAge - 1 })
    const refused = await checkAs(young.child.cookie, loop())
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({
      error: { code: 'TOO_YOUNG', params: { minAge: circuitMinAge } },
    })
    const unknown = await family({ age: null })
    expect((await checkAs(unknown.child.cookie, loop())).json()).toMatchObject({
      error: { code: 'TOO_YOUNG' },
    })
    const untaught = await family({ lesson: false })
    const lesson = await checkAs(untaught.child.cookie, loop())
    expect(lesson.statusCode).toBe(409)
    expect(lesson.json()).toEqual({
      error: {
        code: 'LESSON_REQUIRED',
        params: {
          missing: 'led-polarity,electrical-safety,run-on-batteries',
          path: circuitLessonPaths[0],
        },
      },
    })
    // The two lessons that opened the check before: the safety lesson,
    // added on 26/12, is still missing.
    const before = await family({
      lessons: ['led-polarity', 'run-on-batteries'],
    })
    expect((await checkAs(before.child.cookie, loop())).json()).toEqual({
      error: {
        code: 'LESSON_REQUIRED',
        params: { missing: 'electrical-safety', path: circuitLessonPaths[1] },
      },
    })
    // The lesson of the LED alone: the two others are still missing.
    const half = await family({ lessons: ['led-polarity'] })
    expect((await checkAs(half.child.cookie, loop())).json()).toEqual({
      error: {
        code: 'LESSON_REQUIRED',
        params: {
          missing: 'electrical-safety,run-on-batteries',
          path: circuitLessonPaths[1],
        },
      },
    })
    // The adult checks with no lesson and no age.
    expect((await checkAs(untaught.parent.cookie, loop())).statusCode).toBe(200)
  })

  it('needs the right to read the inventory, and a session', async () => {
    const people = await family({
      grants: workshopPrivilegeCodes.filter(
        (code) => code !== 'inventory.read',
      ),
    })
    expect((await checkAs(people.child.cookie, loop())).statusCode).toBe(403)
    expect(
      (await harness.send('POST', '/circuits/check', { payload: loop() }))
        .statusCode,
    ).toBe(401)
  })

  it('limits the checks an account asks in a minute', async () => {
    const people = await family()
    for (let index = 0; index < circuitChecksPerMinute; index++)
      expect((await checkAs(people.child.cookie, loop())).statusCode).toBe(200)
    const refused = await checkAs(people.child.cookie, loop())
    expect(refused.statusCode).toBe(429)
    expect(refused.headers['retry-after']).toBeDefined()
    expect((await checkAs(people.parent.cookie, loop())).statusCode).toBe(200)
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
    .json<{ id: string; assistant: { circuit?: boolean } | null }[]>()
    .find(({ id }) => id === people.child.id)!.assistant

/** The family's child, its assistant opened with the check of a diagram. */
async function opened(options?: Parameters<typeof family>[0]) {
  const people = await family(options)
  await reconfirm(people.parent.cookie)
  expect((await grant(people, { circuit: true })).statusCode).toBe(200)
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

const registry = (actor: Actor) =>
  toolRegistry(actor, {
    sources: {
      curriculum: harness.database.curriculum,
      inventory: harness.database.inventory,
      projects: harness.database.projects,
      materials: harness.database.materials,
    },
    locale: 'fr',
    readActor: async () => actor,
    log: { warn: vi.fn() },
    conversationId: randomUUID(),
  })

const run = (tools: ToolSet, input: unknown) =>
  tools.circuit_check!.execute!(
    input as never,
    { toolCallId: randomUUID(), messages: [], context: undefined } as never,
  ) as Promise<Record<string, unknown>>

describe('the grant of the check of a diagram', () => {
  it('opens it over tier 2 with the inventory, and closes it with it', async () => {
    const people = await opened()
    expect(await assistantOf(people)).toMatchObject({ circuit: true })
    await reconfirm(people.parent.cookie)
    expect((await grant(people, { tier: 1, circuit: true })).statusCode).toBe(
      400,
    )
    expect((await grant(people, { circuit: false })).statusCode).toBe(200)
    expect(await assistantOf(people)).toMatchObject({ circuit: false })
    expect((await grant(people, { circuit: true })).statusCode).toBe(200)
    expect(
      (
        await harness.send('PATCH', `/children/${people.child.id}/privileges`, {
          cookie: people.parent.cookie,
          payload: { grant: [], revoke: ['inventory.read'] },
        })
      ).statusCode,
    ).toBe(200)
    expect(await assistantOf(people)).toMatchObject({ circuit: false })
    const tools = registry(await actorOf(people.child.username))
    expect(Object.keys(tools)).not.toContain('circuit_check')
    const refused = await grant(people, { circuit: true })
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({ error: { code: 'INVENTORY_REQUIRED' } })
  })
})

describe('the tool circuit_check', () => {
  it('checks the diagram, with the disclaimer and a hint by finding', async () => {
    const people = await opened()
    const tools = registry(await actorOf(people.child.username))
    const result = await run(tools, loop(33))
    expect(result).toMatchObject({
      verdict: 'warnings',
      status: 'to-be-checked-with-the-adult',
      disclaimer: 'L’outil a vérifié le schéma, pas ton montage.',
      page: '/workshop/circuit',
      refusals: [],
      issues: [
        {
          code: 'led-current-high',
          severity: 'warning',
          milliamps: 30.3,
          hint: expect.stringContaining('larger resistor'),
        },
      ],
    })
    expect(result).not.toHaveProperty('answer')
    expect(JSON.stringify(result)).not.toMatch(/\bsafe\b|\bsûr\b|SOLO/i)
    expect(toolDisplay('circuit_check', 'ok', result)).toEqual({
      circuit: {
        verdict: 'warnings',
        refusals: [],
        problems: 0,
        warnings: 1,
        lessonRequired: false,
        path: '/workshop/circuit',
      },
    })
  })

  it('gives the fixed answer of a refused diagram', async () => {
    const people = await opened()
    const tools = registry(await actorOf(people.child.username))
    const result = await run(tools, {
      parts: [{ id: 'B1', kind: 'battery', cell: '18650', count: 1 }],
      nets: [],
    })
    expect(result).toMatchObject({
      verdict: 'refused',
      refusals: [{ code: 'li-ion', part: 'B1' }],
      issues: [],
      materials: [],
      answer: expect.stringContaining(
        'c’est une règle de l’atelier, pas une erreur de ta part',
      ),
    })
    expect(toolDisplay('circuit_check', 'ok', result)).toMatchObject({
      circuit: { verdict: 'refused', refusals: ['li-ion'] },
    })
  })

  it('sends a child to the lesson first, and is not offered too young', async () => {
    const untaught = await opened({ lesson: false })
    const tools = registry(await actorOf(untaught.child.username))
    const result = await run(tools, loop())
    expect(result).toEqual({
      code: 'LESSON_REQUIRED',
      status: 'learn-the-lessons-first',
      missing: ['led-polarity', 'electrical-safety', 'run-on-batteries'],
      path: circuitLessonPaths[0],
    })
    expect(toolDisplay('circuit_check', 'ok', result)).toEqual({
      circuit: {
        verdict: null,
        refusals: [],
        problems: 0,
        warnings: 0,
        lessonRequired: true,
        path: circuitLessonPaths[0],
      },
    })
    expect(
      toolDisplay('circuit_check', 'ok', { error: { code: 'X' } }),
    ).toBeUndefined()
    expect(toolDisplay('circuit_check', 'ok', null)).toBeUndefined()
    const young = await opened({ age: circuitMinAge - 1 })
    const actor = await actorOf(young.child.username)
    expect(tooYoungForCircuits(actor)).toBe(true)
    expect(Object.keys(registry(actor))).not.toContain('circuit_check')
    expect(
      Object.keys(registry(await actorOf(untaught.child.username))),
    ).toContain('circuit_check')
  })

  it('answers TOO_YOUNG to a call past its age, as the route does', async () => {
    const young = await opened({ age: circuitMinAge - 1 })
    const actor = await actorOf(young.child.username)
    const sources = {
      inventory: harness.database.inventory,
      curriculum: harness.database.curriculum,
    }
    expect(await checkCircuitFor(sources, actor, loop() as never)).toEqual({
      gate: { code: 'TOO_YOUNG', minAge: circuitMinAge },
    })
    // A year later, the same child gets the check.
    const later = new Date()
    later.setUTCFullYear(later.getUTCFullYear() + 1)
    expect(
      await checkCircuitFor(sources, actor, loop() as never, later),
    ).toMatchObject({
      check: { verdict: 'nothing-found' },
    })
  })
})
