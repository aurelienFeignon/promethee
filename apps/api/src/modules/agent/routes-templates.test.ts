import { randomBytes, randomUUID } from 'node:crypto'
import type { ToolSet } from 'ai'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  assistantNoticeVersion,
  workshopPrivilegeCodes,
} from '@promethee/contracts'
import type { WorkshopPrivilegeCode } from '@promethee/contracts'
import { createHarness, storeCredential } from '../../test/harness'
import { simulatedModels } from '../../test/agent-models'
import { toActor } from '../access/access'
import type { Actor } from '../access/access'
import { createSealer } from '../keyring/sealing'
import { toolDisplay, toolRegistry } from './tools'

type Harness = Awaited<ReturnType<typeof createHarness>>

/**
 * The templates of tier 5 (ADR 0006, T7): `ai.stl` opens over tier 2 with
 * the child's upload; `stl_template_suggest` gives a link to the form,
 * prefilled with the values that pass, and renders nothing; the parent
 * code confirms the age bounds on the child's device.
 */
vi.setConfig({ testTimeout: 30_000 })

const password = 'mot de passe du parent'
const parentCode = '735102'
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
})

afterAll(() => harness?.close())

let counter = 0
/** A parent with its key and code, and a child of `age` holding `grants`. */
async function family({
  age = 11,
  month = 1,
  grants = workshopPrivilegeCodes,
}: {
  age?: number | null
  month?: number
  grants?: readonly WorkshopPrivilegeCode[]
} = {}) {
  const parent = await harness.signInWithPassword(password, {
    email: `templates-${++counter}@example.com`,
  })
  const credentialId = await storeCredential(
    harness.database,
    sealer,
    parent.id,
    { key: 'sk-ant-FAKE-templates-key-000000000000000' },
  )
  const child = await harness.signIn('CHILD', { guardian: parent.id, grants })
  if (age !== null)
    expect(
      (
        await harness.send('PUT', `/children/${child.id}/birth`, {
          cookie: parent.cookie,
          payload: { year: new Date().getUTCFullYear() - age, month },
        })
      ).statusCode,
    ).toBe(200)
  return { parent, child, credentialId }
}
type Family = Awaited<ReturnType<typeof family>>

const reconfirm = async (cookie: string) =>
  expect(
    (
      await harness.send('POST', '/auth/reconfirm', {
        cookie,
        payload: { password },
      })
    ).statusCode,
  ).toBe(200)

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

/** The family's child, its assistant opened with the templates. */
async function opened(options?: Parameters<typeof family>[0]) {
  const people = await family(options)
  await reconfirm(people.parent.cookie)
  expect((await grant(people, { stl: true })).statusCode).toBe(200)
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

const assistantOf = async (people: Family) =>
  (await harness.send('GET', '/children', { cookie: people.parent.cookie }))
    .json<{ id: string; assistant: { stl?: boolean } | null }[]>()
    .find(({ id }) => id === people.child.id)!.assistant

const actorOf = async (username: string | null) =>
  toActor((await harness.database.auth.findAccount({ username: username! }))!)

/** The tools of `actor`, who may have changed into `current` since. */
const registry = (actor: Actor, current = actor) =>
  toolRegistry(actor, {
    sources: {
      curriculum: harness.database.curriculum,
      inventory: harness.database.inventory,
      projects: harness.database.projects,
      materials: harness.database.materials,
    },
    locale: 'fr',
    readActor: async () => current,
    log: { warn: vi.fn() },
    conversationId: randomUUID(),
  })

const run = (tools: ToolSet, input: unknown) =>
  tools.stl_template_suggest!.execute!(
    input as never,
    { toolCallId: randomUUID(), messages: [], context: undefined } as never,
  ) as Promise<Record<string, unknown>>

describe('the grant of the templates', () => {
  it('opens them over tier 2 only, with the child’s upload', async () => {
    const people = await opened()
    expect(await assistantOf(people)).toMatchObject({ stl: true })
    await reconfirm(people.parent.cookie)
    expect((await grant(people, { tier: 1, stl: true })).statusCode).toBe(400)
    // Granted again without them, the templates close.
    expect((await grant(people, { stl: false })).statusCode).toBe(200)
    expect(await assistantOf(people)).toMatchObject({ stl: false })
    const journal = (
      await harness.send('GET', `/children/${people.child.id}/journal?page=1`, {
        cookie: people.parent.cookie,
      })
    ).json<{ entries: { code: string; type: string }[] }>()
    expect(journal.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'ai.stl', type: 'GRANTED' }),
        expect.objectContaining({ code: 'ai.stl', type: 'REVOKED' }),
      ]),
    )
    // Without the right to upload, the grant is refused, not trimmed.
    const noUpload = await family({
      grants: workshopPrivilegeCodes.filter(
        (code) => code !== 'library.upload',
      ),
    })
    await reconfirm(noUpload.parent.cookie)
    const refused = await grant(noUpload, { stl: true })
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({ error: { code: 'UPLOAD_REQUIRED' } })
    expect((await grant(noUpload, {})).statusCode).toBe(200)
    expect(await assistantOf(noUpload)).toMatchObject({ stl: false })
  })

  it('closes them when the upload is revoked', async () => {
    const people = await opened()
    await reconfirm(people.parent.cookie)
    const revoked = await harness.send(
      'PATCH',
      `/children/${people.child.id}/privileges`,
      {
        cookie: people.parent.cookie,
        payload: { grant: [], revoke: ['library.upload'] },
      },
    )
    expect(revoked.statusCode).toBe(200)
    expect(await assistantOf(people)).toMatchObject({ stl: false })
    const tools = await registry(await actorOf(people.child.username))
    expect(Object.keys(tools)).not.toContain('stl_template_suggest')
  })
})

describe('the tool stl_template_suggest', () => {
  it('lists the reviewed templates, their parameters and their bounds', async () => {
    const people = await opened()
    const tools = await registry(await actorOf(people.child.username))
    const result = await run(tools, {})
    expect(result).toMatchObject({
      templates: [
        {
          slug: 'box-with-lid',
          title: { source: 'template.title' },
          minAge: 10,
          parameters: expect.arrayContaining([
            expect.objectContaining({
              name: 'inner_length',
              min: 20,
              max: 110,
              ageBounds: { min: 20, max: 80 },
            }),
          ]),
        },
        { slug: 'phone-stand' },
        {
          slug: 'text-keychain',
          minAge: 10,
          // The text: its lengths, never a value (A14 révisée).
          parameters: expect.arrayContaining([
            {
              name: 'label',
              label: expect.objectContaining({
                source: 'template.parameter.label',
              }),
              type: 'text',
              minLength: 1,
              maxLength: 4,
              setOnTheFormOnly: true,
            },
          ]),
        },
      ],
    })
    expect(JSON.stringify(result)).not.toContain('ABC')
    expect(toolDisplay('stl_template_suggest', 'ok', result)).toBeUndefined()
  })

  it('prefills the values that pass, and leaves the others to the form', async () => {
    const people = await opened()
    const tools = await registry(await actorOf(people.child.username))
    const result = await run(tools, {
      templateSlug: 'box-with-lid',
      parameters: {
        inner_length: 70,
        inner_width: 95,
        inner_height: 200,
        wall: 2.2,
        clearance: 0.4,
      },
    })
    expect(result).toEqual({
      templateSlug: 'box-with-lid',
      title: expect.objectContaining({ source: 'template.title' }),
      status: 'to-be-set-by-the-child',
      path: '/library/templates/box-with-lid?inner_length=70&clearance=0.4',
      prefilled: { inner_length: 70, clearance: 0.4 },
      notPrefilled: [
        { name: 'inner_width', code: 'AGE_BOUND' },
        { name: 'inner_height', code: 'ABOVE_MAX' },
        { name: 'wall', code: 'OFF_STEP' },
      ],
    })
    expect(toolDisplay('stl_template_suggest', 'ok', result)).toEqual({
      template: { slug: 'box-with-lid', path: result.path },
    })
    // $fn is never a parameter; the rule of the stand reads the values.
    const stand = await run(tools, {
      templateSlug: 'phone-stand',
      parameters: { $fn: 200, lip_height: 6 },
    })
    expect(stand).toMatchObject({
      path: '/library/templates/phone-stand',
      prefilled: {},
      notPrefilled: [
        { name: '$fn', code: 'UNKNOWN' },
        { name: 'lip_height', code: 'RULE' },
      ],
    })
    expect(
      (await run(tools, { templateSlug: 'bird-feeder' })).error,
    ).toBeDefined()
  })

  it('never takes nor gives the text of the keychain', async () => {
    const people = await opened()
    const tools = await registry(await actorOf(people.child.username))
    // A text is no number: the input refuses it.
    expect(
      (
        await run(tools, {
          templateSlug: 'text-keychain',
          parameters: { label: 'Marie' },
        })
      ).error,
    ).toBeDefined()
    // A number in its place is not prefilled; the numbers that pass are.
    const result = await run(tools, {
      templateSlug: 'text-keychain',
      parameters: { label: 4, text_size: 12, hole_diameter: 9 },
    })
    expect(result).toEqual({
      templateSlug: 'text-keychain',
      title: expect.objectContaining({ source: 'template.title' }),
      status: 'to-be-set-by-the-child',
      path: '/library/templates/text-keychain?text_size=12',
      prefilled: { text_size: 12 },
      notPrefilled: [
        { name: 'label', code: 'TEXT_REFUSED' },
        { name: 'hole_diameter', code: 'ABOVE_MAX' },
      ],
    })
  })

  it('drops every suggested value a broken rule reads, after the others', async () => {
    const people = await opened()
    const tools = await registry(await actorOf(people.child.username))
    // A: 62 is off the step; the lip of 6 then fails the rule at 65°.
    expect(
      await run(tools, {
        templateSlug: 'phone-stand',
        parameters: { tilt_angle: 62, lip_height: 6 },
      }),
    ).toMatchObject({
      path: '/library/templates/phone-stand',
      prefilled: {},
      notPrefilled: [
        { name: 'tilt_angle', code: 'OFF_STEP' },
        { name: 'lip_height', code: 'RULE' },
      ],
    })
    // B: each value passes alone, together they need a higher lip.
    expect(
      await run(tools, {
        templateSlug: 'phone-stand',
        parameters: { phone_thickness: 16, tilt_angle: 55 },
      }),
    ).toMatchObject({
      prefilled: {},
      notPrefilled: [
        { name: 'phone_thickness', code: 'RULE' },
        { name: 'tilt_angle', code: 'RULE' },
      ],
    })
  })

  it('is not offered to a child under the audience or of unknown age', async () => {
    const young = await opened({ age: 9 })
    const actor = await actorOf(young.child.username)
    expect(Object.keys(registry(actor))).not.toContain('stl_template_suggest')
    const unknown = { ...actor, birth: null }
    expect(Object.keys(registry(unknown))).not.toContain('stl_template_suggest')
    // Ten this very month is old enough.
    const ten = await opened({ age: 10, month: new Date().getUTCMonth() + 1 })
    const tenActor = await actorOf(ten.child.username)
    const tools = registry(tenActor)
    expect(await run(tools, { templateSlug: 'phone-stand' })).toMatchObject({
      path: '/library/templates/phone-stand',
    })
    // The account is read again at the run: a younger one is refused.
    const stale = registry(tenActor, actor)
    expect(await run(stale, { templateSlug: 'phone-stand' })).toEqual({
      error: { code: 'TOO_YOUNG' },
    })
    expect(await run(stale, {})).toEqual({ error: { code: 'TOO_YOUNG' } })
  })

  it('serves an adult too', async () => {
    await family()
    const parent = toActor(
      (await harness.database.auth.findAccount({
        email: `templates-${counter}@example.com`,
      }))!,
    )
    const tools = await registry(parent)
    expect(await run(tools, { templateSlug: 'phone-stand' })).toMatchObject({
      path: '/library/templates/phone-stand',
    })
  })
})

describe('the parent code on the child’s device', () => {
  it('confirms the age bounds, under the limits of the attempts', async () => {
    const people = await opened()
    const check = (code: string, cookie = people.child.cookie) =>
      harness.send('POST', '/me/parent-code/check', {
        cookie,
        payload: { code },
      })
    expect((await check(parentCode)).json()).toEqual({
      error: { code: 'PARENT_CODE_UNSET' },
    })
    expect(
      (
        await harness.send('PUT', '/me/parent-code', {
          cookie: people.parent.cookie,
          payload: { code: parentCode },
        })
      ).statusCode,
    ).toBe(200)
    expect((await check(parentCode)).statusCode).toBe(204)
    const wrong = await check('000000')
    expect(wrong.statusCode).toBe(400)
    expect(wrong.json()).toEqual({ error: { code: 'PARENT_CODE_INVALID' } })
    expect((await check('')).statusCode).toBe(400)
    // Five wrong codes in a row, and the device waits.
    for (let attempt = 1; attempt < 5; attempt++)
      expect((await check('000000')).statusCode).toBe(400)
    const blocked = await check(parentCode)
    expect(blocked.statusCode).toBe(429)
    expect(blocked.json()).toEqual({ error: { code: 'TOO_MANY_ATTEMPTS' } })
    // The adult confirms on its own account, without a code.
    expect((await check(parentCode, people.parent.cookie)).statusCode).toBe(403)
  })
})
