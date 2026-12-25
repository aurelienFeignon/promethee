import { randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createHarness,
  origin,
  sseFrames,
  storeCredential,
} from '../../test/harness'
import {
  answerParts,
  simulatedModels,
  toolCallParts,
} from '../../test/agent-models'
import { createSealer } from '../keyring/sealing'

type Harness = Awaited<ReturnType<typeof createHarness>>

/** The assistant's read tools through the API, with every workshop module. */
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
      heartbeatMs: 30,
    },
  }))
  base = await harness.app.listen({ port: 0, host: '127.0.0.1' })
})

afterAll(() => harness?.close())

async function adultConversation() {
  const adult = await harness.signIn('PARENT', { operator: false })
  const credentialId = await storeCredential(
    harness.database,
    sealer,
    adult.id,
    { key: 'sk-ant-FAKE-routes-tools-0000000000000' },
  )
  const created = await harness.send('POST', '/agent/conversations', {
    cookie: adult.cookie,
    payload: { credentialId, model: 'claude-haiku-5-5' },
  })
  return { adult, id: created.json<{ id: string }>().id }
}

/** A project of two lines through REST: one covered, one short. */
async function nightLight(cookie: string) {
  const created = (
    await harness.send('POST', '/projects', {
      cookie,
      payload: { title: 'Veilleuse', description: 'Pour la chambre.' },
    })
  ).json<{ id: string }>()
  const item = async (name: string, quantity: number) =>
    (
      await harness.send('POST', '/inventory', {
        cookie,
        payload: {
          name,
          category: 'ELECTRONICS',
          unit: 'PIECE',
          quantity,
          lowStockThreshold: null,
          location: null,
          note: null,
        },
      })
    ).json<{ id: string }>().id
  for (const [itemId, quantity] of [
    [await item('Résistance', 8), 2],
    [await item('LED verte', 0), 1],
  ] as const)
    await harness.send('POST', `/projects/${created.id}/materials`, {
      cookie,
      payload: { itemId, quantity, note: null },
    })
  return created.id
}

const post = (cookie: string, id: string, body: object) =>
  fetch(`${base}/api/v1/agent/conversations/${id}/messages`, {
    method: 'POST',
    headers: {
      cookie,
      origin,
      connection: 'close',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  })

describe('read tools through the API', () => {
  it('streams the calls and the chips of the API, then keeps the calls only', async () => {
    const { adult, id } = await adultConversation()
    const projectId = await nightLight(adult.cookie)
    const response = await post(adult.cookie, id, {
      content: 'Il me manque quoi pour la veilleuse ?',
      context: { kind: 'project', projectId },
    })
    expect(response.status).toBe(200)
    const [first] = [await models.nextCall()]
    expect(first!.options.tools?.map(({ name }) => name)).toContain(
      'project_missing',
    )
    first!.push(...toolCallParts(['project_missing', { projectId }, 'x1']))
    first!.close()
    const second = await models.nextCall()
    second.push(...answerParts('Il te manque une LED verte.'))
    second.close()
    const events = await sseFrames(response).events()
    const tools = events.filter(({ type }) => type === 'tool')
    expect(tools).toEqual([
      { type: 'tool', id: 'x1', name: 'project_missing', status: 'running' },
      {
        type: 'tool',
        id: 'x1',
        name: 'project_missing',
        status: 'ok',
        missing: {
          projectId,
          lines: [
            expect.objectContaining({ name: 'Résistance', status: 'ok' }),
            expect.objectContaining({
              name: 'LED verte',
              status: 'short',
              shortage: 1,
            }),
          ],
        },
      },
    ])
    // The chips carry the statuses of the bill of materials, as REST reads it.
    const bill = (
      await harness.send('GET', `/projects/${projectId}/materials`, {
        cookie: adult.cookie,
      })
    ).json<{ entries: { status: string }[] }>()
    expect(
      (
        tools[1] as { missing: { lines: { status: string }[] } }
      ).missing.lines.map(({ status }) => status),
    ).toEqual(bill.entries.map(({ status }) => status))
    // REST reads the calls back, without their results.
    const detail = await harness.send('GET', `/agent/conversations/${id}`, {
      cookie: adult.cookie,
    })
    expect(detail.json().messages[1]).toMatchObject({
      content: 'Il te manque une LED verte.',
      toolCalls: [
        { name: 'project_missing', status: 'ok', size: expect.any(Number) },
      ],
    })
    expect(detail.body).not.toContain('Résistance')
  })

  it('refuses a context it cannot check before the stream opens', async () => {
    const { adult, id } = await adultConversation()
    const before = models.calls.length
    const missing = await post(adult.cookie, id, {
      content: 'Bonjour',
      context: { kind: 'project', projectId: randomUUID() },
    })
    expect(missing.status).toBe(404)
    expect(await missing.json()).toEqual({ error: { code: 'NOT_FOUND' } })
    const unknownKind = await post(adult.cookie, id, {
      content: 'Bonjour',
      context: { kind: 'artifact', id: randomUUID() },
    })
    expect(unknownKind.status).toBe(400)
    const usage = await harness.send('GET', '/agent/usage', {
      cookie: adult.cookie,
    })
    expect(usage.json()).toMatchObject({ used: 0 })
    expect(models.calls).toHaveLength(before)
  })

  it('keeps the assistant closed to a child, even granted every workshop code', async () => {
    const child = await harness.signIn('CHILD')
    const profile = await harness.send('GET', '/me', { cookie: child.cookie })
    expect(profile.json().privileges).not.toContainEqual(
      expect.stringMatching(/^ai\./),
    )
    const list = await harness.send('GET', '/agent/conversations', {
      cookie: child.cookie,
    })
    expect(list.statusCode).toBe(403)
    const { id } = await adultConversation()
    const sent = await post(child.cookie, id, { content: 'Bonjour' })
    expect(sent.status).toBe(403)
  })
})
