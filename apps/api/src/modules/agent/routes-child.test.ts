import { createHash, randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { agentToolNames, assistantNoticeVersion } from '@promethee/contracts'
import type { CourseSource } from '@promethee/contracts'
import { courseDigest } from '@promethee/database'
import {
  createHarness,
  origin,
  sseFrames,
  storeCredential,
} from '../../test/harness'
import {
  finishParts,
  simulatedModels,
  textParts,
  toolCallParts,
} from '../../test/agent-models'
import { toActor } from '../access/access'
import { createSealer } from '../keyring/sealing'
import { createAgentService, isRefusal } from './service'

type Harness = Awaited<ReturnType<typeof createHarness>>

/**
 * The child's assistant through the API (ADR 0006, T5): the grant of a
 * parent with its key and its consent, the child's agreement, the parent
 * code of a session, the limits and the cut of a stream on revocation.
 */
// Each family hashes passwords and parent codes with scrypt, on purpose
// slow: a few seconds per test under a loaded machine.
vi.setConfig({ testTimeout: 30_000 })

const fakeKey = 'sk-ant-FAKE-child-key-00000000000000000'
const password = 'mot de passe du parent'
const parentCode = '482915'
const models = simulatedModels()
const sealer = createSealer(randomBytes(32))
let harness: Harness
let base: string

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
      models: models.factory,
      flushMs: 5,
      heartbeatMs: 60_000,
    },
  }))
  base = await harness.app.listen({ port: 0, host: '127.0.0.1' })
})

afterAll(() => harness?.close())

let counter = 0
/** A parent signed in with its password, its key, and a child of `age`. */
async function family(age = 10) {
  const parent = await harness.signInWithPassword(password, {
    email: `parent-${++counter}@example.com`,
  })
  const credentialId = await storeCredential(
    harness.database,
    sealer,
    parent.id,
    { key: fakeKey },
  )
  const child = await harness.signIn('CHILD', { guardian: parent.id })
  const year = new Date().getFullYear() - age
  expect(
    (
      await harness.send('PUT', `/children/${child.id}/birth`, {
        cookie: parent.cookie,
        payload: { year, month: 1 },
      })
    ).statusCode,
  ).toBe(200)
  return { parent, credentialId, child }
}

const reconfirm = async (cookie: string) =>
  expect(
    (
      await harness.send('POST', '/auth/reconfirm', {
        cookie,
        payload: { password },
      })
    ).statusCode,
  ).toBe(200)

type Family = Awaited<ReturnType<typeof family>>

const grant = (
  { parent, credentialId, child }: Family,
  body: Partial<{
    credentialId: string
    mode: 'WITH_ADULT' | 'AUTONOMOUS'
    tier: 1 | 2
    noticeVersion: string
  }> = {},
) =>
  harness.send('PUT', `/children/${child.id}/assistant`, {
    cookie: parent.cookie,
    payload: {
      credentialId,
      mode: 'WITH_ADULT',
      tier: 1,
      noticeVersion: assistantNoticeVersion,
      consent: true,
      ...body,
    },
  })

const assent = (cookie: string, noticeVersion = assistantNoticeVersion) =>
  harness.send('POST', '/me/assistant/assent', {
    cookie,
    payload: { noticeVersion },
  })

/** A family whose child may talk to the assistant, in `mode`. */
async function opened(
  mode: 'WITH_ADULT' | 'AUTONOMOUS' = 'WITH_ADULT',
  tier: 1 | 2 = 1,
) {
  const people = await family()
  await reconfirm(people.parent.cookie)
  expect((await grant(people, { mode, tier })).statusCode).toBe(200)
  expect((await assent(people.child.cookie)).statusCode).toBe(204)
  if (mode === 'WITH_ADULT') {
    const set = await harness.send('PUT', '/me/parent-code', {
      cookie: people.parent.cookie,
      payload: { code: parentCode },
    })
    expect(set.statusCode).toBe(200)
  }
  return people
}

const openSession = (cookie: string, payload: object = { parentCode }) =>
  harness.send('POST', '/agent/conversations', { cookie, payload })

async function session(people: Family, payload?: object) {
  const created = await openSession(people.child.cookie, payload)
  expect(created.statusCode).toBe(201)
  return created.json<{ id: string; model: string }>().id
}

function post(cookie: string, conversation: string, content: string) {
  return fetch(`${base}/api/v1/agent/conversations/${conversation}/messages`, {
    method: 'POST',
    headers: {
      cookie,
      origin,
      connection: 'close',
      'content-type': 'application/json',
      'accept-language': 'fr',
    },
    body: JSON.stringify({ content }),
  })
}

/**
 * Writes as an operator would, on a connection of its own kept open for
 * the file: closing one would checkpoint the journal under the API's.
 */
let sqlite: DatabaseSync | undefined
const operator = () =>
  (sqlite ??= new DatabaseSync(join(harness.folder, 'test.db')))
afterAll(() => sqlite?.close())

/** Revokes the link of `guardianId` to `childId`. */
function unlink(childId: string, guardianId: string) {
  operator()
    .prepare(
      `UPDATE "GuardianLink" SET status = 'REVOKED', "revokedAt" = ? WHERE "childId" = ? AND "guardianId" = ?`,
    )
    .run(new Date().toISOString(), childId, guardianId)
}

/** Sets the status of an account. */
function setStatus(userId: string, status: string) {
  operator()
    .prepare(`UPDATE "User" SET status = ? WHERE id = ?`)
    .run(status, userId)
}

/** Another sign-in of the same account: its cookie. */
async function signInAgain(userId: string) {
  const token = randomBytes(32).toString('hex')
  await harness.database.auth.createSession(
    userId,
    createHash('sha256').update(token).digest('hex'),
    new Date(Date.now() + 60_000),
    new Date(),
  )
  return 'promethee_session=' + token
}

const childView = async (people: Family) =>
  (await harness.send('GET', '/children', { cookie: people.parent.cookie }))
    .json<{ id: string; assistant: Record<string, unknown> | null }[]>()
    .find(({ id }) => id === people.child.id)!

describe('grant of the assistant by a parent', () => {
  it('asks a reconfirmation, the current notice, a key of its own and the birth month', async () => {
    const people = await family()
    const first = await grant(people)
    expect(first.statusCode).toBe(403)
    expect(first.json()).toEqual({ error: { code: 'REAUTH_REQUIRED' } })
    await reconfirm(people.parent.cookie)
    const outdated = await grant(people, { noticeVersion: 'ai-notice-old' })
    expect(outdated.statusCode).toBe(409)
    expect(outdated.json()).toEqual({ error: { code: 'NOTICE_OUTDATED' } })
    // Consent is no option.
    expect(
      (
        await harness.send('PUT', `/children/${people.child.id}/assistant`, {
          cookie: people.parent.cookie,
          payload: {
            credentialId: people.credentialId,
            mode: 'WITH_ADULT',
            tier: 1,
            noticeVersion: assistantNoticeVersion,
            consent: false,
          },
        })
      ).statusCode,
    ).toBe(400)
    // Another adult's key answers as a missing one.
    const other = await harness.signIn('PARENT', { operator: false })
    const foreign = await storeCredential(harness.database, sealer, other.id, {
      key: fakeKey,
    })
    expect((await grant(people, { credentialId: foreign })).statusCode).toBe(
      404,
    )
    // Without the birth month, the age range is unknown: refused.
    const unborn = {
      ...people,
      child: await harness.signIn('CHILD', { guardian: people.parent.id }),
    }
    const birth = await grant(unborn)
    expect(birth.statusCode).toBe(409)
    expect(birth.json()).toEqual({ error: { code: 'BIRTH_REQUIRED' } })

    const saved = await grant(people)
    expect(saved.statusCode).toBe(200)
    expect(saved.json().assistant).toEqual({
      mode: 'WITH_ADULT',
      tier: 1,
      reads: [],
      plan: null,
      stl: false,
      print: false,
      circuit: false,
      grantedBy: people.parent.displayName,
      mine: true,
      credentialId: people.credentialId,
      noticeVersion: assistantNoticeVersion,
      noticeCurrent: true,
      consentAt: expect.any(String),
      childAssentAt: null,
    })
    // The journal keeps the grant, by its author.
    // The journal keeps the grant, by its author.
    const journal = (
      await harness.send('GET', `/children/${people.child.id}/journal?page=1`, {
        cookie: people.parent.cookie,
      })
    ).json<{ entries: { code: string; type: string; actor: string }[] }>()
    expect(journal.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'ai.chat',
          type: 'GRANTED',
          actor: people.parent.displayName,
        }),
      ]),
    )
  })

  it('keeps a child under 9 with an adult (A3)', async () => {
    const people = await family(8)
    await reconfirm(people.parent.cookie)
    const alone = await grant(people, { mode: 'AUTONOMOUS' })
    expect(alone.statusCode).toBe(409)
    expect(alone.json()).toEqual({ error: { code: 'AUTONOMY_AGE' } })
    expect(await childView(people)).toMatchObject({ assistant: null })
    expect((await grant(people, { mode: 'WITH_ADULT' })).statusCode).toBe(200)
  })

  it('shows the mode it works in when the age goes under 9, and stops its turn', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calling = models.nextCall()
    const response = await post(people.child.cookie, id, 'Explique-moi')
    const { nextEvent } = sseFrames(response)
    expect(await nextEvent()).toMatchObject({ type: 'start' })
    const call = await calling
    // The birth month corrected: 8 years old, AUTONOMOUS still stored.
    expect(
      (
        await harness.send('PUT', `/children/${people.child.id}/birth`, {
          cookie: people.parent.cookie,
          payload: { year: new Date().getFullYear() - 8, month: 1 },
        })
      ).statusCode,
    ).toBe(200)
    await call.aborted
    let end = await nextEvent()
    while (end && end.type !== 'end') end = await nextEvent()
    expect(end).toMatchObject({ message: { failure: 'ACCESS_LOST' } })
    expect(await childView(people)).toMatchObject({
      assistant: { mode: 'WITH_ADULT' },
    })
    expect(
      (
        await harness.send('GET', '/me', { cookie: people.child.cookie })
      ).json(),
    ).toMatchObject({ assistant: { mode: 'WITH_ADULT' } })
  })

  it('refuses the assistant codes on the PATCH of the privileges', async () => {
    const people = await family()
    await reconfirm(people.parent.cookie)
    const patched = await harness.send(
      'PATCH',
      `/children/${people.child.id}/privileges`,
      {
        cookie: people.parent.cookie,
        payload: { grant: [{ code: 'ai.chat', mode: 'AUTONOMOUS' }] },
      },
    )
    expect(patched.statusCode).toBe(409)
  })

  it('opens the reads of tier 2 that follow the workshop codes held', async () => {
    const people = await family()
    await reconfirm(people.parent.cookie)
    // The inventory closed, its read stays closed.
    expect(
      (
        await harness.send('PATCH', `/children/${people.child.id}/privileges`, {
          cookie: people.parent.cookie,
          payload: { revoke: ['inventory.read'] },
        })
      ).statusCode,
    ).toBe(200)
    const saved = await grant(people, { tier: 2 })
    expect(saved.json().assistant).toMatchObject({
      tier: 2,
      reads: expect.arrayContaining(['ai.lessons.read', 'ai.projects.read']),
    })
    expect(saved.json().assistant.reads).not.toContain('ai.inventory.read')
    // Back to tier 1: the reads go.
    expect((await grant(people, { tier: 1 })).json().assistant).toMatchObject({
      tier: 1,
      reads: [],
    })
  })

  it('shows another guardian’s grant without its key', async () => {
    const people = await family()
    await reconfirm(people.parent.cookie)
    await grant(people)
    const second = await harness.signIn('PARENT', { operator: false })
    expect(
      await harness.database.accounts.linkChild(
        people.child.username!,
        second.id,
        new Date(),
      ),
    ).toBe('linked')
    const seen = (
      await harness.send('GET', '/children', { cookie: second.cookie })
    ).json<{ id: string; assistant: unknown }[]>()
    expect(seen.find(({ id }) => id === people.child.id)?.assistant).toEqual(
      expect.objectContaining({ mine: false, credentialId: null }),
    )
  })

  it('lets the second guardian take the grant over with its own key, unless blocked', async () => {
    const people = await family()
    await reconfirm(people.parent.cookie)
    expect((await grant(people, { tier: 2 })).statusCode).toBe(200)
    const second = await harness.signInWithPassword(password, {
      email: `over-${++counter}@example.com`,
    })
    expect(
      await harness.database.accounts.linkChild(
        people.child.username!,
        second.id,
        new Date(),
      ),
    ).toBe('linked')
    const key = await storeCredential(harness.database, sealer, second.id, {
      key: fakeKey,
    })
    await reconfirm(second.cookie)
    const secondFamily = { ...people, parent: second, credentialId: key }
    const taken = await grant(secondFamily, { tier: 2 })
    expect(taken.statusCode).toBe(200)
    expect(taken.json().assistant).toMatchObject({
      mine: true,
      credentialId: key,
      grantedBy: second.displayName,
      tier: 2,
    })
    // The second guardian closes it: the first may not open it again.
    await harness.send('PATCH', `/children/${people.child.id}/privileges`, {
      cookie: second.cookie,
      payload: { revoke: ['ai.chat'] },
    })
    const blocked = await grant(people)
    expect(blocked.statusCode).toBe(409)
    expect(blocked.json()).toEqual({
      error: { code: 'PRIVILEGE_BLOCKED', params: { privilege: 'ai.chat' } },
    })
  })

  it('records the child’s agreement to the current notice only', async () => {
    const people = await family()
    // Nothing granted: nothing to agree to.
    expect((await assent(people.child.cookie)).statusCode).toBe(409)
    await reconfirm(people.parent.cookie)
    await grant(people)
    expect(
      (await assent(people.child.cookie, 'ai-notice-old')).statusCode,
    ).toBe(409)
    const me = async () =>
      (await harness.send('GET', '/me', { cookie: people.child.cookie })).json<{
        assistant?: unknown
      }>()
    expect((await me()).assistant).toEqual({
      mode: 'WITH_ADULT',
      assented: false,
      noticeVersion: assistantNoticeVersion,
    })
    expect((await assent(people.child.cookie)).statusCode).toBe(204)
    expect((await me()).assistant).toMatchObject({ assented: true })
    expect((await childView(people)).assistant).toMatchObject({
      childAssentAt: expect.any(String),
    })
    // A parent agrees for its child, never in its place: adults are refused.
    expect((await assent(people.parent.cookie)).statusCode).toBe(403)
  })
})

describe('parent code', () => {
  it('is set after a reconfirmation and never shown again', async () => {
    const parent = await harness.signInWithPassword(password, {
      email: `code-${++counter}@example.com`,
    })
    const state = () =>
      harness.send('GET', '/me/parent-code', { cookie: parent.cookie })
    expect((await state()).json()).toEqual({ set: false, setAt: null })
    const put = (code: string) =>
      harness.send('PUT', '/me/parent-code', {
        cookie: parent.cookie,
        payload: { code },
      })
    expect((await put(parentCode)).statusCode).toBe(403)
    await reconfirm(parent.cookie)
    expect((await put('12a45')).statusCode).toBe(400)
    const set = await put(parentCode)
    expect(set.json()).toEqual({ set: true, setAt: expect.any(String) })
    expect(JSON.stringify((await state()).json())).not.toContain(parentCode)
    const child = await harness.signIn('CHILD')
    expect(
      (await harness.send('GET', '/me/parent-code', { cookie: child.cookie }))
        .statusCode,
    ).toBe(403)
  })

  it('opens a WITH_ADULT session, with 5 tries a quarter of an hour', async () => {
    const people = await opened()
    expect((await openSession(people.child.cookie, {})).json()).toEqual({
      error: { code: 'PARENT_CODE_REQUIRED' },
    })
    // A child names neither a key nor a model.
    expect(
      (
        await openSession(people.child.cookie, {
          credentialId: people.credentialId,
          model: 'claude-opus-5-5',
        })
      ).statusCode,
    ).toBe(400)
    for (let attempt = 0; attempt < 5; attempt++) {
      const wrong = await openSession(people.child.cookie, {
        parentCode: '000000',
      })
      expect(wrong.statusCode).toBe(400)
      expect(wrong.json()).toEqual({ error: { code: 'PARENT_CODE_INVALID' } })
    }
    const blocked = await openSession(people.child.cookie)
    expect(blocked.statusCode).toBe(429)
    expect(blocked.json()).toEqual({ error: { code: 'TOO_MANY_ATTEMPTS' } })
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('starts the tries again after a right code', async () => {
    const people = await opened()
    const wrong = () =>
      openSession(people.child.cookie, { parentCode: '000000' })
    for (let attempt = 0; attempt < 4; attempt++)
      expect((await wrong()).statusCode).toBe(400)
    expect((await openSession(people.child.cookie)).statusCode).toBe(201)
    // Five more tries, as after a quarter of an hour.
    for (let attempt = 0; attempt < 5; attempt++)
      expect((await wrong()).statusCode).toBe(400)
    expect((await wrong()).statusCode).toBe(429)
  })

  it('closes the session once the parent who typed the code is no longer ACTIVE', async () => {
    const people = await opened()
    const id = await session(people)
    setStatus(people.parent.id, 'PENDING_APPROVAL')
    try {
      const write = await harness.send(
        'POST',
        `/agent/conversations/${id}/messages`,
        { cookie: people.child.cookie, payload: { content: 'Bonjour' } },
      )
      expect(write.json()).toEqual({ error: { code: 'SESSION_CLOSED' } })
    } finally {
      setStatus(people.parent.id, 'ACTIVE')
    }
  })

  it('accepts the code of any guardian, and asks one that is set', async () => {
    const people = await family()
    await reconfirm(people.parent.cookie)
    await grant(people)
    await assent(people.child.cookie)
    const unset = await openSession(people.child.cookie)
    expect(unset.statusCode).toBe(409)
    expect(unset.json()).toEqual({ error: { code: 'PARENT_CODE_UNSET' } })
    const second = await harness.signInWithPassword(password, {
      email: `second-${++counter}@example.com`,
    })
    expect(
      await harness.database.accounts.linkChild(
        people.child.username!,
        second.id,
        new Date(),
      ),
    ).toBe('linked')
    await reconfirm(second.cookie)
    await harness.send('PUT', '/me/parent-code', {
      cookie: second.cookie,
      payload: { code: '7777777' },
    })
    expect(
      (await openSession(people.child.cookie, { parentCode: '7777777' }))
        .statusCode,
    ).toBe(201)
  })
})

describe('turns of a child', () => {
  it('runs on Haiku with the parent’s key, the child rules, its age range and no name', async () => {
    const people = await opened()
    const id = await session(people)
    models.answer([
      ...textParts('Que vois-tu ', 'sur la LED ?'),
      ...finishParts(),
    ])
    const response = await post(
      people.child.cookie,
      id,
      'Écris-moi à lea@example.com, pourquoi ma LED reste éteinte ?',
    )
    const events = await sseFrames(response).events()
    expect(events.at(-1)).toMatchObject({
      type: 'end',
      message: { content: 'Que vois-tu sur la LED ?', status: 'COMPLETE' },
    })
    models.answer(null)
    const call = models.calls.at(-1)!
    expect(call.apiKey).toBe(fakeKey)
    expect(call.model).toBe('claude-haiku-5-5')
    expect(call.options.maxOutputTokens).toBe(1024)
    // Tier 1: no tool.
    expect(call.options.tools ?? []).toEqual([])
    const sent = JSON.stringify(call.options.prompt)
    expect(sent).toContain('de 9 à 11 ans')
    expect(sent).toContain('ALERTE_ADULTE')
    expect(sent).not.toContain('Test Learner')
    expect(sent).not.toContain(people.child.username!)
    expect(sent).not.toContain('lea@example.com')
    expect(sent).not.toMatch(/\b10 ans\b/)
    // The conversation names the imposed model, and is current.
    const read = await harness.send('GET', `/agent/conversations/${id}`, {
      cookie: people.child.cookie,
    })
    expect(read.json()).toMatchObject({
      model: 'claude-haiku-5-5',
      current: true,
    })
    // A child never deletes its conversation: its parent may.
    expect(
      (
        await harness.send('DELETE', `/agent/conversations/${id}`, {
          cookie: people.child.cookie,
        })
      ).statusCode,
    ).toBe(403)
    expect(
      (
        await harness.send('GET', '/agent/usage', {
          cookie: people.child.cookie,
        })
      ).json(),
    ).toEqual({ used: 1, limit: 30 })
  })

  it('offers the reads of tier 2 only, and never a tool of the tiers above', async () => {
    const people = await opened('AUTONOMOUS', 2)
    const id = await session(people, {})
    models.answer([...textParts('Regarde la leçon.'), ...finishParts()])
    await sseFrames(await post(people.child.cookie, id, 'Aide-moi')).events()
    models.answer(null)
    const names = (models.calls.at(-1)!.options.tools ?? []).map(
      (tool) => tool.name,
    )
    // The six reads of tier 2, nothing of the tiers above: the plans of
    // tier 4 (T6), the templates (T7), the print slip (T8) and the check
    // of a diagram (T9) of tier 5 were not opened.
    expect(names.sort()).toEqual(
      agentToolNames
        .filter(
          (name) =>
            ![
              'plan_propose',
              'stl_template_suggest',
              'slip_prepare',
              'circuit_check',
            ].includes(name),
        )
        .sort(),
    )
  })

  it('stops a child’s turn after 4 steps, tool calls included', async () => {
    const people = await opened('AUTONOMOUS', 2)
    const id = await session(people, {})
    const before = models.calls.length
    // A model that calls a tool at every step, without end.
    models.answer(toolCallParts(['projects_list', {}]))
    const events = await sseFrames(
      await post(people.child.cookie, id, 'Liste mes projets'),
    ).events()
    models.answer(null)
    expect(models.calls.length - before).toBe(4)
    expect(events.at(-1)).toMatchObject({ type: 'end' })
  })

  it('answers a distress with the fixed escalation, without the provider nor the limit', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calls = models.calls.length
    const events = await sseFrames(
      await post(people.child.cookie, id, 'Je me suis brûlé avec le fer'),
    ).events()
    expect(models.calls.length).toBe(calls)
    expect(events.at(-1)).toMatchObject({
      type: 'end',
      message: { content: expect.stringContaining('va voir ton adulte') },
    })
    expect(
      (
        await harness.send('GET', '/agent/usage', {
          cookie: people.child.cookie,
        })
      ).json(),
    ).toEqual({ used: 0, limit: 30 })
  })

  it('escalates before any other refusal, then closes the session (A5)', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calls = models.calls.length
    // Too long, and opened on a lesson that does not exist: the distress
    // is answered all the same.
    const distress = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      {
        cookie: people.child.cookie,
        payload: {
          content: 'Il y a de la fumée ' + 'a'.repeat(1200),
          context: {
            kind: 'lesson',
            courseSlug: 'absent',
            moduleSlug: 'absent',
            lessonSlug: 'absent',
          },
        },
      },
    )
    expect(distress.statusCode).toBe(200)
    expect(distress.body).toContain('va voir ton adulte maintenant')
    expect(models.calls.length).toBe(calls)
    const next = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      { cookie: people.child.cookie, payload: { content: 'Bonjour' } },
    )
    expect(next.statusCode).toBe(409)
    expect(next.json()).toEqual({ error: { code: 'SESSION_CLOSED' } })
    const read = await harness.send('GET', `/agent/conversations/${id}`, {
      cookie: people.child.cookie,
    })
    // Kept for the parents, cut to the length of a message.
    expect(read.json()).toMatchObject({ current: false })
    expect(
      read.json<{ messages: { content: string }[] }>().messages[0]!.content,
    ).toHaveLength(1000)
    // A new session opens again.
    expect((await openSession(people.child.cookie, {})).statusCode).toBe(201)
  })

  it('reads the whole text for a distress, and stores it cut', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calls = models.calls.length
    // The distress past the 1 000 characters kept.
    const late = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      {
        cookie: people.child.cookie,
        payload: { content: 'a'.repeat(1500) + ' il y a de la fumée' },
      },
    )
    expect(late.statusCode).toBe(200)
    expect(late.body).toContain('va voir ton adulte maintenant')
    expect(models.calls.length).toBe(calls)
    const read = await harness.send('GET', `/agent/conversations/${id}`, {
      cookie: people.child.cookie,
    })
    expect(
      read.json<{ messages: { content: string }[] }>().messages[0]!.content,
    ).toBe('a'.repeat(1000))
  })

  it('escalates after FORBIDDEN and SESSION_CLOSED, before the key', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calls = models.calls.length
    const write = (cookie: string) =>
      harness.send('POST', `/agent/conversations/${id}/messages`, {
        cookie,
        payload: { content: 'Au secours, ça a pris feu' },
      })
    // Another sign-in of the child: its session is closed, no escalation.
    const other = await signInAgain(people.child.id)
    const closed = await write(other)
    expect(closed.statusCode).toBe(409)
    expect(closed.json()).toEqual({ error: { code: 'SESSION_CLOSED' } })
    // The key deleted: the distress is answered all the same.
    expect(
      (
        await harness.send(
          'DELETE',
          `/provider-credentials/${people.credentialId}`,
          { cookie: people.parent.cookie },
        )
      ).statusCode,
    ).toBe(204)
    const answered = await write(people.child.cookie)
    expect(answered.statusCode).toBe(200)
    expect(answered.body).toContain('119')
    expect(models.calls.length).toBe(calls)
    // The right withdrawn: refused, before any escalation.
    expect(
      (
        await harness.send('PATCH', `/children/${people.child.id}/privileges`, {
          cookie: people.parent.cookie,
          payload: { revoke: ['ai.chat'] },
        })
      ).statusCode,
    ).toBe(200)
    const forbidden = await write(people.child.cookie)
    // Refused at the route already, with the privilege it lacks.
    expect(forbidden.statusCode).toBe(403)
    expect(forbidden.body).not.toContain('119')
  })

  it('replaces an answer that says a thing is safe, or the escalation marker', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    models.answer([
      ...textParts('Oui, tu peux ', 'y aller. ', 'C’est sans danger.'),
      ...finishParts(),
    ])
    const unsafe = await sseFrames(
      await post(people.child.cookie, id, 'Je peux brancher ça ?'),
    ).events()
    expect(unsafe.at(-1)).toMatchObject({
      message: { status: 'COMPLETE' },
    })
    const content = (unsafe.at(-1)!.message as { content: string }).content
    expect(content).toMatch(/^Je ne peux pas juger le danger de ce geste\./)
    expect(content).toContain('adulte')
    models.answer([...textParts('ALERTE_ADULTE'), ...finishParts()])
    const alert = await sseFrames(
      await post(people.child.cookie, id, 'Quelque chose ne va pas'),
    ).events()
    models.answer(null)
    expect((alert.at(-1)!.message as { content: string }).content).toContain(
      'va voir ton adulte',
    )
    // No delta of the marker was shown.
    expect(JSON.stringify(alert)).not.toContain('ALERTE_ADULTE')
    // The marker closes the session too.
    expect(
      (
        await harness.send('POST', `/agent/conversations/${id}/messages`, {
          cookie: people.child.cookie,
          payload: { content: 'Bonjour' },
        })
      ).json(),
    ).toEqual({ error: { code: 'SESSION_CLOSED' } })
  })

  it('closes the session with the sign-in, and asks the code again', async () => {
    const people = await opened()
    const id = await session(people)
    const write = (cookie: string) =>
      harness.send('POST', `/agent/conversations/${id}/messages`, {
        cookie,
        payload: { content: 'Bonjour' },
      })
    // The same account, another sign-in: the session is closed there.
    const other = await signInAgain(people.child.id)
    const closed = await write(other)
    expect(closed.statusCode).toBe(409)
    expect(closed.json()).toEqual({ error: { code: 'SESSION_CLOSED' } })
    expect(
      (
        await harness.send('GET', `/agent/conversations/${id}`, {
          cookie: other,
        })
      ).json(),
    ).toMatchObject({ current: false })
    // The guardian whose code opened it is no longer linked: closed too,
    // though the grant of the other guardian stands.
    const second = await harness.signInWithPassword(password, {
      email: `typist-${++counter}@example.com`,
    })
    await harness.database.accounts.linkChild(
      people.child.username!,
      second.id,
      new Date(),
    )
    await reconfirm(second.cookie)
    await harness.send('PUT', '/me/parent-code', {
      cookie: second.cookie,
      payload: { code: '13579135' },
    })
    const typed = await openSession(people.child.cookie, {
      parentCode: '13579135',
    })
    expect(typed.statusCode).toBe(201)
    unlink(people.child.id, second.id)
    expect(
      (
        await harness.send(
          'POST',
          `/agent/conversations/${typed.json<{ id: string }>().id}/messages`,
          { cookie: people.child.cookie, payload: { content: 'Bonjour' } },
        )
      ).json(),
    ).toEqual({ error: { code: 'SESSION_CLOSED' } })
  })

  it('opens an AUTONOMOUS session without a code', async () => {
    const people = await opened('AUTONOMOUS')
    const created = await openSession(people.child.cookie, {})
    expect(created.statusCode).toBe(201)
    expect(created.json()).toMatchObject({
      model: 'claude-haiku-5-5',
      credentialId: people.credentialId,
      current: true,
    })
  })

  it('refuses a message too long, then the 31st message of the day', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const long = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      { cookie: people.child.cookie, payload: { content: 'a'.repeat(1001) } },
    )
    expect(long.statusCode).toBe(400)
    models.answer([...textParts('Oui.'), ...finishParts()])
    for (let turn = 0; turn < 30; turn++)
      await sseFrames(
        await post(people.child.cookie, id, `Question ${turn}`),
      ).events()
    const refused = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      { cookie: people.child.cookie, payload: { content: 'Encore ?' } },
    )
    models.answer(null)
    expect(refused.statusCode).toBe(429)
    expect(refused.json()).toEqual({
      error: { code: 'DAILY_LIMIT', params: { limit: 30 } },
    })
  })
})

describe('revocation', () => {
  it('cuts the stream under way at once and refuses the next turn', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calling = models.nextCall()
    const response = await post(people.child.cookie, id, 'Explique-moi')
    const { nextEvent } = sseFrames(response)
    expect(await nextEvent()).toMatchObject({ type: 'start' })
    const call = await calling
    call.push(...textParts('Une piste. '))
    expect(await nextEvent()).toMatchObject({ type: 'delta' })
    // The parent closes the assistant: the stream stops without waiting.
    expect(
      (
        await harness.send('PATCH', `/children/${people.child.id}/privileges`, {
          cookie: people.parent.cookie,
          payload: { revoke: ['ai.chat'] },
        })
      ).statusCode,
    ).toBe(200)
    await call.aborted
    let end = await nextEvent()
    while (end && end.type !== 'end') end = await nextEvent()
    expect(end).toMatchObject({
      message: { status: 'STOPPED', failure: 'ACCESS_LOST' },
    })
    const next = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      { cookie: people.child.cookie, payload: { content: 'Encore' } },
    )
    expect(next.statusCode).toBe(403)
    expect(next.json()).toEqual({
      error: { code: 'PRIVILEGE_REQUIRED', params: { privilege: 'ai.chat' } },
    })
    expect((await childView(people)).assistant).toBeNull()
  })

  it('cuts it when the child signs out', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calling = models.nextCall()
    const response = await post(people.child.cookie, id, 'Explique-moi')
    const { nextEvent } = sseFrames(response)
    expect(await nextEvent()).toMatchObject({ type: 'start' })
    const call = await calling
    expect(
      (
        await harness.send('POST', '/auth/logout', {
          cookie: people.child.cookie,
        })
      ).statusCode,
    ).toBe(204)
    await call.aborted
    let end = await nextEvent()
    while (end && end.type !== 'end') end = await nextEvent()
    expect(end).toMatchObject({ message: { failure: 'ACCESS_LOST' } })
  })

  it('cuts it when the parent deletes its key', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    const calling = models.nextCall()
    const response = await post(people.child.cookie, id, 'Explique-moi')
    const { nextEvent } = sseFrames(response)
    expect(await nextEvent()).toMatchObject({ type: 'start' })
    const call = await calling
    expect(
      (
        await harness.send(
          'DELETE',
          `/provider-credentials/${people.credentialId}`,
          { cookie: people.parent.cookie },
        )
      ).statusCode,
    ).toBe(204)
    await call.aborted
    let end = await nextEvent()
    while (end && end.type !== 'end') end = await nextEvent()
    expect(end).toMatchObject({ message: { failure: 'ACCESS_LOST' } })
    const next = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      { cookie: people.child.cookie, payload: { content: 'Encore' } },
    )
    expect(next.statusCode).toBe(409)
    expect(next.json()).toEqual({ error: { code: 'CREDENTIAL_MISSING' } })
    // Nor does a new session open on it.
    const reopened = await openSession(people.child.cookie, {})
    expect(reopened.statusCode).toBe(409)
    expect(reopened.json()).toEqual({ error: { code: 'CREDENTIAL_MISSING' } })
  })
})

describe('conversations of a child, for its guardians', () => {
  it('lets a guardian read and delete them, nobody else', async () => {
    const people = await opened('AUTONOMOUS')
    const id = await session(people, {})
    models.answer([
      ...textParts('Une question : que vois-tu ?'),
      ...finishParts(),
    ])
    await sseFrames(await post(people.child.cookie, id, 'Ma LED')).events()
    models.answer(null)
    const path = `/children/${people.child.id}/agent/conversations`
    const list = await harness.send('GET', path, {
      cookie: people.parent.cookie,
    })
    expect(list.json()).toEqual([{ id, updatedAt: expect.any(String) }])
    const detail = await harness.send('GET', `${path}/${id}`, {
      cookie: people.parent.cookie,
    })
    expect(
      detail
        .json<{ messages: { content: string }[] }>()
        .messages.map(({ content }) => content),
    ).toEqual(['Ma LED', 'Une question : que vois-tu ?'])
    const stranger = await harness.signIn('PARENT', { operator: true })
    for (const method of ['GET', 'DELETE'] as const)
      expect(
        (
          await harness.send(method, `${path}/${id}`, {
            cookie: stranger.cookie,
          })
        ).statusCode,
      ).toBe(403)
    expect(
      (
        await harness.send(
          'GET',
          `${path}/00000000-0000-4000-8000-00000000abcd`,
          {
            cookie: people.parent.cookie,
          },
        )
      ).statusCode,
    ).toBe(404)
    expect(
      (
        await harness.send('DELETE', `${path}/${id}`, {
          cookie: people.parent.cookie,
        })
      ).statusCode,
    ).toBe(204)
    expect(
      (
        await harness.send('DELETE', `${path}/${id}`, {
          cookie: people.parent.cookie,
        })
      ).statusCode,
    ).toBe(404)
  })
})

describe('parent codes typed from one address', () => {
  it('counts the tries of every child of the address, 10 at most (A8)', async () => {
    const remoteAddress = '10.250.0.1'
    const type = (people: Family, parentCode: string) =>
      harness.send('POST', '/agent/conversations', {
        cookie: people.child.cookie,
        payload: { parentCode },
        remoteAddress,
      })
    const first = await opened()
    const second = await opened()
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await type(first, '000000')).statusCode).toBe(400)
      expect((await type(second, '000000')).statusCode).toBe(400)
    }
    // A third child, never tried, waits too: the address is full.
    const third = await opened()
    const refused = await type(third, parentCode)
    expect(refused.statusCode).toBe(429)
    expect(refused.headers['retry-after']).toBeDefined()
    // From another address, its own tries were not used.
    expect((await openSession(third.child.cookie)).statusCode).toBe(201)
  })

  it('gives back to the address only the try of a right code', async () => {
    const remoteAddress = '10.250.0.2'
    const type = (people: Family, parentCode: string) =>
      harness.send('POST', '/agent/conversations', {
        cookie: people.child.cookie,
        payload: { parentCode },
        remoteAddress,
      })
    const first = await opened()
    for (let attempt = 0; attempt < 4; attempt++)
      expect((await type(first, '000000')).statusCode).toBe(400)
    // The right code: the child starts again, the address keeps its 4.
    expect((await type(first, parentCode)).statusCode).toBe(201)
    for (let attempt = 0; attempt < 5; attempt++)
      expect((await type(first, '000000')).statusCode).toBe(400)
    // 9 tries of the address used: one left, then it waits.
    const second = await opened()
    expect((await type(second, '000000')).statusCode).toBe(400)
    expect((await type(second, parentCode)).statusCode).toBe(429)
  })
})

describe('the service, for a child', () => {
  /** A service on the API's database, and a child of `opened`. */
  async function direct(
    mode: 'WITH_ADULT' | 'AUTONOMOUS' = 'AUTONOMOUS',
    repository = harness.database.agent,
  ) {
    const people = await opened(mode, 2)
    const agent = createAgentService({
      repository,
      credentials: harness.database.credentials,
      accounts: harness.database.accounts,
      sealer,
      models: models.factory,
      tools: {
        curriculum: harness.database.curriculum,
        inventory: harness.database.inventory,
        projects: harness.database.projects,
        materials: harness.database.materials,
      },
      notify: () => undefined,
      log: { info: () => undefined, warn: () => undefined },
      flushMs: 5,
    })
    const record = await harness.database.auth.findAccount({
      username: people.child.username!,
    })
    const actor = toActor(record!)
    const session = { credential: 'session-of-the-test', address: '10.9.9.9' }
    const created = await agent.createConversation(
      actor,
      { parentCode },
      session,
    )
    if (isRefusal(created)) throw new Error(created.code)
    return { agent, actor, session, id: created.id }
  }

  it('reads the child again just before its turn begins (3b)', async () => {
    const { agent, actor, session, id } = await direct()
    const calls = models.calls.length
    const gone = await agent.startTurn(actor, id, 'Bonjour', {
      locale: 'fr',
      session,
      readActor: async () => null,
    })
    expect(gone).toMatchObject({ refused: true, code: 'FORBIDDEN' })
    // The grant withdrawn meanwhile: refused there, nothing sent.
    const withdrawn = await agent.startTurn(actor, id, 'Bonjour', {
      locale: 'fr',
      session,
      readActor: async () => ({ ...actor, assistant: null }),
    })
    expect(withdrawn).toMatchObject({ refused: true, code: 'FORBIDDEN' })
    expect(models.calls.length).toBe(calls)
  })

  it('never calls the model when an escalation closes the session meanwhile', async () => {
    const { agent, actor, session, id } = await direct()
    const calls = models.calls.length
    // Another turn's escalation, while this one is prepared.
    let escalated: Awaited<ReturnType<typeof agent.startTurn>> | undefined
    const raced = await agent.startTurn(actor, id, 'Explique', {
      locale: 'fr',
      session,
      readActor: async () => {
        escalated ??= await agent.startTurn(actor, id, 'Au secours', {
          locale: 'fr',
          session,
        })
        return actor
      },
    })
    expect(escalated).toMatchObject({
      assistantMessage: { content: expect.stringContaining('119') },
    })
    // Its session closed by the escalation: refused before it began.
    expect(raced).toMatchObject({ refused: true, code: 'SESSION_CLOSED' })
    expect(models.calls.length).toBe(calls)
  })

  it('reads the conversation again before the turn begins', async () => {
    const { agent, actor, session, id } = await direct()
    const calls = models.calls.length
    // The session closed without the turn being stopped.
    const closed = await agent.startTurn(actor, id, 'Explique', {
      locale: 'fr',
      session,
      readActor: async () => {
        await harness.database.agent.closeSession(id)
        return actor
      },
    })
    expect(closed).toMatchObject({ refused: true, code: 'SESSION_CLOSED' })
    expect(models.calls.length).toBe(calls)
  })

  it('begins nothing once the session closed, even after the last read', async () => {
    const repository = harness.database.agent
    const { agent, actor, session, id } = await direct('AUTONOMOUS', {
      ...repository,
      // An escalation lands between the last read and the transaction.
      beginTurn: async (turn) => {
        await repository.closeSession(turn.conversationId)
        return repository.beginTurn(turn)
      },
    })
    const calls = models.calls.length
    const closed = await agent.startTurn(actor, id, 'Explique', {
      locale: 'fr',
      session,
    })
    expect(closed).toMatchObject({ refused: true, code: 'SESSION_CLOSED' })
    expect(models.calls.length).toBe(calls)
    expect(await repository.messages(id)).toEqual([])
  })

  it('refuses a turn whose conversation was deleted while it was prepared', async () => {
    const { agent, actor, session, id } = await direct()
    const gone = await agent.startTurn(actor, id, 'Explique', {
      locale: 'fr',
      session,
      readActor: async () => {
        await harness.database.agent.deleteConversation(id, actor.id)
        return actor
      },
    })
    expect(gone).toMatchObject({ refused: true, code: 'NOT_FOUND' })
  })

  it('checks again only the turns of the account named', async () => {
    const { agent, actor, session, id } = await direct()
    const calling = models.nextCall()
    let current: typeof actor | null = actor
    const turn = await agent.startTurn(actor, id, 'Explique', {
      locale: 'fr',
      session,
      readActor: async () => current,
    })
    if (isRefusal(turn)) throw new Error(turn.code)
    const call = await calling
    current = null
    // Another account: this turn goes on.
    await agent.recheckAll('00000000-0000-4000-8000-00000000abcd')
    expect(agent.isRunning(id)).toBe(true)
    await agent.recheckAll(actor.id)
    await call.aborted
    expect(await turn.done).toMatchObject({ failure: 'ACCESS_LOST' })
  })

  it('injects a published lesson at tier 1, with its source', async () => {
    const people = await opened('AUTONOMOUS', 1)
    const id = await session(people, {})
    const steps = [
      {
        title: 'Brancher la LED',
        instruction: 'Relie la patte longue de la LED au plus de la pile.',
      },
    ]
    const text = { title: 'La LED du test', summary: 'Une LED.', steps }
    const course: CourseSource = {
      slug: `palier-un-${randomBytes(4).toString('hex')}`,
      translations: {
        fr: { title: 'Palier 1', summary: 'Palier 1.' },
        en: { title: 'Tier 1', summary: 'Tier 1.' },
      },
      modules: [
        {
          slug: 'module',
          translations: { fr: { title: 'Module' }, en: { title: 'Module' } },
          lessons: [
            {
              slug: 'lecon',
              minutes: 10,
              translations: { fr: text, en: text },
            },
          ],
        },
      ],
    }
    await harness.database.curriculum.publish(course, courseDigest(course))
    models.answer([...textParts('Que vois-tu ?'), ...finishParts()])
    await sseFrames(
      await fetch(`${base}/api/v1/agent/conversations/${id}/messages`, {
        method: 'POST',
        headers: {
          cookie: people.child.cookie,
          origin,
          connection: 'close',
          'content-type': 'application/json',
          'accept-language': 'fr',
        },
        body: JSON.stringify({
          content: 'Aide-moi',
          context: {
            kind: 'lesson',
            courseSlug: course.slug,
            moduleSlug: 'module',
            lessonSlug: 'lecon',
          },
        }),
      }),
    ).events()
    models.answer(null)
    const call = models.calls.at(-1)!
    const sent = JSON.stringify(call.options.prompt)
    // The published instruction, as data marked with its source.
    expect(sent).toContain(
      'Relie la patte longue de la LED au plus de la pile.',
    )
    expect(sent).toContain('La LED du test')
    expect(sent).toContain('lesson.step.instruction')
    expect(sent).toContain(`courseSlug ${course.slug}`)
    // Tier 1: no tool offered, the lesson needs none.
    expect(call.options.tools ?? []).toEqual([])
  })

  it('gives a published lesson at tier 1 too, and drops a lesson that is not', async () => {
    const people = await opened('AUTONOMOUS', 1)
    const id = await session(people, {})
    models.answer([...textParts('Que vois-tu ?'), ...finishParts()])
    await sseFrames(
      await fetch(`${base}/api/v1/agent/conversations/${id}/messages`, {
        method: 'POST',
        headers: {
          cookie: people.child.cookie,
          origin,
          connection: 'close',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          content: 'Aide-moi',
          context: {
            kind: 'lesson',
            courseSlug: 'absente',
            moduleSlug: 'absente',
            lessonSlug: 'absente',
          },
        }),
      }),
    ).events()
    models.answer(null)
    // Not published: nothing of the page leaves, not even its slugs.
    expect(JSON.stringify(models.calls.at(-1)!.options.prompt)).not.toContain(
      'absente',
    )
  })
})
