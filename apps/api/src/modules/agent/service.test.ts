import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { streamText } from 'ai'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { maxAgentTurns } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { migratedDatabaseUrl, testHousehold } from '../../test/harness'
import {
  finishParts,
  simulatedModels,
  textParts,
} from '../../test/agent-models'
import { toActor } from '../access/access'
import { createSealer } from '../keyring/sealing'
import { anthropicModels, echoAnswer, echoModels } from './models'
import { createAgentService, dayStart, failureOf } from './service'
import type { AgentServiceOptions } from './service'

let folder: string
let database: Awaited<ReturnType<typeof createDatabase>>
const sealer = createSealer(randomBytes(32))
const fakeKey = 'sk-ant-FAKE-service-key-00000000000000'
const log = { info: vi.fn(), warn: vi.fn() }

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-agent-'))
  database = await createDatabase(await migratedDatabaseUrl(folder))
})

afterAll(async () => {
  await database?.close()
  await rm(folder, { recursive: true, force: true })
})

const actorOf = (
  id: string,
  status: 'ACTIVE' | 'PENDING_APPROVAL' = 'ACTIVE',
) =>
  toActor({
    id,
    role: 'PARENT',
    status,
    isOperator: false,
    householdId: testHousehold,
    guardians: [],
    wards: [],
    privileges: [],
  })

/** An adult, its key and a conversation on it. */
async function setUp(model = 'claude-sonnet-5-6') {
  const owner = await database.auth.createAccount({
    email: `${randomUUID()}@example.com`,
    displayName: 'Adulte',
    role: 'PARENT',
    passwordHash: 'unused',
    householdId: testHousehold,
  })
  const credentialId = randomUUID()
  await database.credentials.create(
    {
      id: credentialId,
      ownerId: owner.id,
      provider: 'ANTHROPIC',
      label: 'Clé',
      createdAt: new Date(),
      ...sealer.seal(
        { id: credentialId, ownerId: owner.id, provider: 'ANTHROPIC' },
        fakeKey,
      ),
    },
    5,
  )
  const conversation = await database.agent.createConversation({
    id: randomUUID(),
    ownerId: owner.id,
    credentialId,
    model,
    now: new Date(),
  })
  return { actor: actorOf(owner.id), id: conversation.id, credentialId }
}

function service(options: Partial<AgentServiceOptions> = {}) {
  const models = simulatedModels()
  return {
    models,
    agent: createAgentService({
      repository: database.agent,
      credentials: database.credentials,
      sealer,
      models: models.factory,
      notify: vi.fn(),
      log,
      flushMs: 5,
      ...options,
    }),
  }
}

const turn = (
  agent: ReturnType<typeof service>['agent'],
  actor: ReturnType<typeof actorOf>,
  id: string,
) => agent.startTurn(actor, id, 'Bonjour', { locale: 'en' })

describe('agent service', () => {
  it('ends a turn on its total delay, as a failure', async () => {
    const { agent } = service({ turnTimeoutMs: 40 })
    const { actor, id } = await setUp()
    const started = await turn(agent, actor, id)
    if (started.refused) throw new Error('refused')
    expect(await started.done).toMatchObject({
      status: 'FAILED',
      failure: 'PROVIDER_TIMEOUT',
    })
  })

  it('refuses before any call: no keyring key, pending adult, bad key, unknown model, full conversation', async () => {
    const { actor, id } = await setUp()
    expect(
      await turn(service({ sealer: null }).agent, actor, id),
    ).toMatchObject({
      status: 409,
      code: 'FEATURE_UNAVAILABLE',
    })
    expect(
      await service({ sealer: null }).agent.createConversation(actor, {
        credentialId: randomUUID(),
        model: 'claude-haiku-5-5',
      }),
    ).toMatchObject({ code: 'FEATURE_UNAVAILABLE' })
    const pending = actorOf(actor.id, 'PENDING_APPROVAL')
    const { agent, models } = service()
    expect(await turn(agent, pending, id)).toMatchObject({ status: 403 })
    expect(
      await agent.createConversation(pending, {
        credentialId: randomUUID(),
        model: 'claude-haiku-5-5',
      }),
    ).toMatchObject({ status: 403 })
    // Another keyring key cannot open it: refused, the reason logged
    // without the key.
    const other = service({ sealer: createSealer(randomBytes(32)) })
    expect(await turn(other.agent, actor, id)).toMatchObject({
      code: 'CREDENTIAL_MISSING',
    })
    expect(JSON.stringify(log.warn.mock.calls)).not.toContain(fakeKey)
    // A model dropped from the list since.
    const old = await setUp('claude-2')
    expect(await turn(agent, old.actor, old.id)).toMatchObject({
      status: 400,
      code: 'INVALID_REQUEST',
    })
    expect(models.calls).toHaveLength(0)
  })

  it('refuses a turn past the longest conversation', async () => {
    const { agent, models } = service()
    const { actor, id } = await setUp()
    await database.agent.setDailyLimit(1000, new Date())
    models.answer([...textParts('ok'), ...finishParts()])
    try {
      for (let index = 0; index < maxAgentTurns; index++) {
        const started = await turn(agent, actor, id)
        if (started.refused) throw new Error(started.code)
        await started.done
      }
      expect(await turn(agent, actor, id)).toMatchObject({
        status: 409,
        code: 'CONVERSATION_FULL',
        params: { limit: maxAgentTurns },
      })
    } finally {
      await database.agent.setDailyLimit(50, new Date())
    }
  })

  it('tells every turn interrupted when the API closes', async () => {
    const { agent, models } = service()
    const { actor, id } = await setUp()
    const calling = models.nextCall()
    const started = await turn(agent, actor, id)
    if (started.refused) throw new Error('refused')
    await calling
    expect(agent.isRunning(id)).toBe(true)
    agent.stopAll()
    expect(await started.done).toMatchObject({
      status: 'FAILED',
      failure: 'INTERRUPTED',
    })
    expect(agent.isRunning(id)).toBe(false)
  })

  it('keeps the first reason of a stop, and logs a piece not saved', async () => {
    const repository = {
      ...database.agent,
      saveProgress: (() =>
        Promise.reject(
          new Error('busy'),
        )) as unknown as typeof database.agent.saveProgress,
    }
    const { agent, models } = service({ repository })
    const { actor, id } = await setUp()
    const calling = models.nextCall()
    const started = await turn(agent, actor, id)
    if (started.refused) throw new Error('refused')
    const call = await calling
    call.push(...textParts('Un ', 'morceau'))
    await vi.waitFor(() =>
      expect(log.warn).toHaveBeenCalledWith(
        { conversationId: id, cause: 'Error' },
        'Assistant progress not saved',
      ),
    )
    // The pieces received before the route listens are handed first.
    const pieces: string[] = []
    started.listen((text) => pieces.push(text))
    call.push({ type: 'text-delta', id: 't', delta: '.' })
    await vi.waitFor(() => expect(pieces).toEqual(['Un ', 'morceau', '.']))
    started.abort('stopped')
    started.abort('disconnected')
    expect(await started.done).toMatchObject({
      status: 'STOPPED',
      failure: null,
      content: 'Un morceau.',
    })
  })

  it('fails a turn whose model cannot be built, and skips empty answers', async () => {
    const broken = service({
      models: () => {
        throw new Error('no model')
      },
    })
    const { actor, id } = await setUp()
    const first = await turn(broken.agent, actor, id)
    if (first.refused) throw new Error('refused')
    expect(await first.done).toMatchObject({
      status: 'FAILED',
      failure: 'PROVIDER_ERROR',
      content: '',
    })
    // The empty answer is not sent back to the model.
    const { agent, models } = service()
    models.answer([...textParts('ok'), ...finishParts()])
    const second = await turn(agent, actor, id)
    if (second.refused) throw new Error('refused')
    await second.done
    const roles = models.calls[0]!.options.prompt.map(({ role }) => role)
    expect(roles).not.toContain('assistant')
    expect(roles.filter((role) => role === 'user')).toHaveLength(2)
  })

  it('builds the Anthropic model on the official address, without a call', () => {
    const model = anthropicModels('sk-ant-FAKE-unused', 'claude-haiku-5-5')
    expect(typeof model).toBe('object')
    expect(model).toMatchObject({ modelId: 'claude-haiku-5-5' })
    expect(String((model as { provider: string }).provider)).toContain(
      'anthropic',
    )
  })

  it('reads a provider failure from its status only', () => {
    expect(failureOf({ statusCode: 401 })).toEqual({
      failure: 'KEY_REFUSED',
      cause: 'HTTP 401',
    })
    expect(failureOf({ lastError: { statusCode: 503 } })).toEqual({
      failure: 'PROVIDER_BUSY',
      cause: 'HTTP 503',
    })
    expect(failureOf(new TypeError('fetch failed sk-ant-x'))).toEqual({
      failure: 'PROVIDER_ERROR',
      cause: 'TypeError',
    })
    expect(failureOf('odd')).toEqual({
      failure: 'PROVIDER_ERROR',
      cause: 'unknown',
    })
    expect(dayStart(new Date('2026-12-25T23:59:00+01:00')).toISOString()).toBe(
      '2026-12-25T00:00:00.000Z',
    )
  })
})

describe('echo model', () => {
  it('streams its fixed answer in pieces, without any provider', async () => {
    const result = streamText({
      model: echoModels(0)('unused', 'claude-haiku-5-5'),
      prompt: 'Bonjour',
    })
    const pieces: string[] = []
    for await (const piece of result.textStream) pieces.push(piece)
    expect(pieces).toEqual(echoAnswer)
    await expect(
      echoModels(0)('unused', 'claude-haiku-5-5').doGenerate({ prompt: [] }),
    ).rejects.toThrow('only streams')
  })
})
