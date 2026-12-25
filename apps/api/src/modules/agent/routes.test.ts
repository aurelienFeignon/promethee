import { randomBytes } from 'node:crypto'
import { APICallError } from 'ai'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { RealtimeEvent } from '@promethee/contracts'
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
} from '../../test/agent-models'
import { createEventBus } from '../events/bus'
import { createSealer } from '../keyring/sealing'

type Harness = Awaited<ReturnType<typeof createHarness>>

/** An obviously fake key: no provider is ever called. */
const fakeKey = 'sk-ant-FAKE-agent-key-0000000000000000'
const secretText = 'Question privée de l’adulte 42'

const models = simulatedModels()
const bus = createEventBus()
const published: RealtimeEvent[] = []
bus.subscribe((event) => void published.push(event))
const logs: string[] = []
const sealer = createSealer(randomBytes(32))
let harness: Harness
let base: string

beforeAll(async () => {
  harness = await createHarness(
    (database) => ({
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
      events: bus,
    }),
    [origin],
    logs,
  )
  base = await harness.app.listen({ port: 0, host: '127.0.0.1' })
})

afterAll(() => harness?.close())

/** An approved adult holding a key of its own. */
async function adultWithKey(operator = false) {
  const adult = await harness.signIn('PARENT', { operator })
  const credentialId = await storeCredential(
    harness.database,
    sealer,
    adult.id,
    { key: fakeKey },
  )
  return { ...adult, credentialId }
}

async function conversationOf(
  adult: Awaited<ReturnType<typeof adultWithKey>>,
  model = 'claude-sonnet-5-6',
) {
  const created = await harness.send('POST', '/agent/conversations', {
    cookie: adult.cookie,
    payload: { credentialId: adult.credentialId, model },
  })
  expect(created.statusCode).toBe(201)
  return created.json<{ id: string }>().id
}

/** Sends a message over a real connection and reads the stream. */
async function post(
  cookie: string,
  conversation: string,
  content = secretText,
  signal?: AbortSignal,
) {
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
    signal,
  })
}

const detail = async (cookie: string, id: string) =>
  (await harness.send('GET', `/agent/conversations/${id}`, { cookie })).json<{
    messages: {
      role: string
      content: string
      status: string
      failure: string | null
    }[]
  }>()

async function until(check: () => Promise<boolean>) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error('Condition not met')
}

describe('conversations', () => {
  it('opens a conversation on a key of its own, among the listed models', async () => {
    const adult = await adultWithKey()
    const other = await adultWithKey()
    const refused = await harness.send('POST', '/agent/conversations', {
      cookie: adult.cookie,
      payload: { credentialId: other.credentialId, model: 'claude-sonnet-5-6' },
    })
    expect(refused.statusCode).toBe(404)
    // Only the listed models, by their exact identifier.
    const unknown = await harness.send('POST', '/agent/conversations', {
      cookie: adult.cookie,
      payload: { credentialId: adult.credentialId, model: 'claude-3' },
    })
    expect(unknown.statusCode).toBe(400)
    const id = await conversationOf(adult, 'claude-haiku-5-5')
    const list = await harness.send('GET', '/agent/conversations', {
      cookie: adult.cookie,
    })
    // The list names the conversations only; the detail tells the rest.
    expect(list.json()).toEqual([{ id, updatedAt: expect.any(String) }])
    expect(
      (
        await harness.send('GET', `/agent/conversations/${id}`, {
          cookie: adult.cookie,
        })
      ).json(),
    ).toMatchObject({
      id,
      credentialId: adult.credentialId,
      model: 'claude-haiku-5-5',
      messages: [],
    })
  })

  it('streams a turn, records it and lets REST read it again', async () => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    models.answer([
      ...textParts('Bon', 'jour **à** toi'),
      ...finishParts(21, 9),
    ])
    published.length = 0
    const response = await post(adult.cookie, id)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'text/event-stream; charset=utf-8',
    )
    expect(response.headers.get('x-accel-buffering')).toBe('no')
    const received = await sseFrames(response).events()
    expect(received.map(({ type }) => type)).toEqual([
      'start',
      'delta',
      'delta',
      'end',
    ])
    expect(received[0]).toMatchObject({
      userMessage: { role: 'USER', content: secretText, status: 'COMPLETE' },
      assistantMessage: { role: 'ASSISTANT', content: '', status: 'STREAMING' },
    })
    expect(received[3]).toMatchObject({
      message: {
        content: 'Bonjour **à** toi',
        status: 'COMPLETE',
        failure: null,
        inputTokens: 21,
        outputTokens: 9,
      },
    })
    const call = models.calls.at(-1)!
    // An explicit instance per turn, with the adult's own key.
    expect(call.apiKey).toBe(fakeKey)
    expect(call.model).toBe('claude-sonnet-5-6')
    expect(call.options.maxOutputTokens).toBe(4096)
    expect(call.options.tools ?? []).toEqual([])

    const read = await detail(adult.cookie, id)
    expect(read.messages.map(({ role, status }) => [role, status])).toEqual([
      ['USER', 'COMPLETE'],
      ['ASSISTANT', 'COMPLETE'],
    ])
    expect(
      (
        await harness.send('GET', '/agent/usage', { cookie: adult.cookie })
      ).json(),
    ).toEqual({ used: 1, limit: 50 })

    // The bus learns that the turn ended, by identifiers only.
    expect(published).toEqual([
      {
        type: 'agent.message.completed',
        conversationId: id,
        messageId: (received[3]!.message as { id: string }).id,
        by: adult.id,
      },
    ])
    expect(JSON.stringify(published)).not.toContain('jour')

    // The next turn sends the conversation so far.
    models.answer([...textParts('Encore'), ...finishParts()])
    await sseFrames(await post(adult.cookie, id, 'Et ensuite ?')).events()
    const prompt = JSON.stringify(models.calls.at(-1)!.options.prompt)
    expect(prompt).toContain(secretText)
    expect(prompt).toContain('Bonjour **à** toi')
    expect(prompt).toContain('Et ensuite ?')
    expect(prompt).toContain('un programme, pas une personne')
    models.answer(null)
  })

  it('saves the text by pieces, runs one turn at a time and stops at the provider', async () => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    const calling = models.nextCall()
    const response = await post(adult.cookie, id)
    const { nextEvent: next } = sseFrames(response)
    expect(await next()).toMatchObject({ type: 'start' })
    const call = await calling
    call.push(...textParts('Une réponse ', 'partielle'))
    expect(await next()).toEqual({ type: 'delta', text: 'Une réponse ' })
    // After a cut, REST shows the partial text with its status.
    await until(
      async () =>
        (await detail(adult.cookie, id)).messages[1]?.content ===
        'Une réponse partielle',
    )
    expect((await detail(adult.cookie, id)).messages[1]?.status).toBe(
      'STREAMING',
    )
    const second = await harness.send(
      'POST',
      `/agent/conversations/${id}/messages`,
      { cookie: adult.cookie, payload: { content: 'Encore' } },
    )
    expect(second.statusCode).toBe(409)
    expect(second.json()).toEqual({ error: { code: 'TURN_IN_PROGRESS' } })

    const stopped = await harness.send(
      'POST',
      `/agent/conversations/${id}/stop`,
      {
        cookie: adult.cookie,
      },
    )
    expect(stopped.statusCode).toBe(204)
    expect(await call.aborted).toBe('stopped')
    let last: Record<string, unknown> | null = null
    for (let event = await next(); event; event = await next()) last = event
    expect(last).toMatchObject({
      type: 'end',
      message: {
        content: 'Une réponse partielle',
        status: 'STOPPED',
        failure: null,
      },
    })
    // Stopping without a turn changes nothing.
    expect(
      (
        await harness.send('POST', `/agent/conversations/${id}/stop`, {
          cookie: adult.cookie,
        })
      ).statusCode,
    ).toBe(204)
  })

  it('stops the turn when the connection closes', async () => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    const calling = models.nextCall()
    const abort = new AbortController()
    const response = await post(adult.cookie, id, secretText, abort.signal)
    const call = await calling
    call.push(...textParts('Coupé'))
    const { nextEvent: next } = sseFrames(response)
    await next()
    await next()
    abort.abort()
    expect(await call.aborted).toBe('disconnected')
    await until(
      async () =>
        (await detail(adult.cookie, id)).messages[1]?.status === 'STOPPED',
    )
    expect((await detail(adult.cookie, id)).messages[1]).toMatchObject({
      content: 'Coupé',
      failure: 'DISCONNECTED',
    })
  })

  it('stops the turn when the session ends', async () => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    const calling = models.nextCall()
    const response = await post(adult.cookie, id)
    const call = await calling
    call.push(...textParts('Avant'))
    await harness.send('POST', '/auth/logout', { cookie: adult.cookie })
    expect(await call.aborted).toBe('access')
    const received = await sseFrames(response).events()
    expect(received.at(-1)).toMatchObject({
      type: 'end',
      message: { status: 'STOPPED', failure: 'ACCESS_LOST', content: 'Avant' },
    })
  })

  it('answers 404 for the conversation of another adult', async () => {
    const owner = await adultWithKey()
    const id = await conversationOf(owner)
    const stranger = await adultWithKey()
    for (const [method, url] of [
      ['GET', `/agent/conversations/${id}`],
      ['DELETE', `/agent/conversations/${id}`],
      ['POST', `/agent/conversations/${id}/stop`],
      ['POST', `/agent/conversations/${id}/messages`],
    ] as const) {
      const response = await harness.send(method, url, {
        cookie: stranger.cookie,
        ...(method === 'POST' &&
          url.endsWith('messages') && {
            payload: { content: 'Bonjour' },
          }),
      })
      expect(response.statusCode, `${method} ${url}`).toBe(404)
    }
    // The owner still has it.
    expect((await detail(owner.cookie, id)).messages).toEqual([])
  })

  it('refuses a child, which has no assistant before T5', async () => {
    const child = await harness.signIn('CHILD')
    const response = await harness.send('GET', '/agent/conversations', {
      cookie: child.cookie,
    })
    expect(response.statusCode).toBe(403)
  })

  it('deletes a conversation on request, its turn first', async () => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    const calling = models.nextCall()
    const response = await post(adult.cookie, id)
    const call = await calling
    const removed = await harness.send('DELETE', `/agent/conversations/${id}`, {
      cookie: adult.cookie,
    })
    expect(removed.statusCode).toBe(204)
    expect(await call.aborted).toBe('stopped')
    await sseFrames(response).events()
    expect(
      (
        await harness.send('GET', `/agent/conversations/${id}`, {
          cookie: adult.cookie,
        })
      ).statusCode,
    ).toBe(404)
    // Its usage still counts: deleting does not lift the daily limit.
    expect(
      (
        await harness.send('GET', '/agent/usage', { cookie: adult.cookie })
      ).json(),
    ).toMatchObject({ used: 1 })
  })

  it('keeps a conversation readable once its key is deleted, but runs no turn', async () => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    await harness.send(
      'DELETE',
      `/provider-credentials/${adult.credentialId}`,
      {
        cookie: adult.cookie,
      },
    )
    expect(
      (
        await harness.send('GET', `/agent/conversations/${id}`, {
          cookie: adult.cookie,
        })
      ).json(),
    ).toMatchObject({ credentialId: null })
    const refused = await post(adult.cookie, id)
    expect(refused.status).toBe(409)
    expect(await refused.json()).toEqual({
      error: { code: 'CREDENTIAL_MISSING' },
    })
  })
})

describe('bus', () => {
  it('tells the author alone that a turn ended, without any text', async () => {
    const adult = await adultWithKey()
    const stranger = await adultWithKey()
    const id = await conversationOf(adult)
    const open = (cookie: string) =>
      fetch(`${base}/api/v1/events`, {
        headers: { cookie, connection: 'close' },
      })
    const own = await open(adult.cookie)
    const other = await open(stranger.cookie)
    const ownFrames = own.body!.pipeThrough(new TextDecoderStream()).getReader()
    const otherFrames = other
      .body!.pipeThrough(new TextDecoderStream())
      .getReader()
    models.answer([...textParts(secretText), ...finishParts()])
    const turn = await sseFrames(await post(adult.cookie, id)).events()
    models.answer(null)
    let received = ''
    while (!received.includes('agent.message.completed'))
      received += (await ownFrames.read()).value ?? ''
    const notice = JSON.parse(
      received
        .split('\n\n')
        .find((frame) => frame.includes('agent.'))!
        .slice(6),
    )
    expect(notice).toEqual({
      type: 'agent.message.completed',
      conversationId: id,
      messageId: (turn.at(-1)!.message as { id: string }).id,
      by: adult.id,
    })
    expect(received).not.toContain(secretText)
    // The other adult's stream only gets its first frame and heartbeats.
    const first = await otherFrames.read()
    const stray = await Promise.race([
      otherFrames.read().then(({ value }) => value ?? ''),
      new Promise<string>((resolve) => setTimeout(() => resolve(''), 100)),
    ])
    expect(`${first.value}${stray}`).not.toContain('agent.')
    await ownFrames.cancel()
    await otherFrames.cancel()
  })
})

describe('daily limit', () => {
  it('is set by the operator and stops cleanly, before or during a turn', async () => {
    const operator = await adultWithKey(true)
    expect(
      (
        await harness.send('GET', '/settings/agent', {
          cookie: operator.cookie,
        })
      ).json(),
    ).toEqual({ dailyMessages: 50 })
    const set = (dailyMessages: number) =>
      harness.send('PUT', '/settings/agent', {
        cookie: operator.cookie,
        payload: { dailyMessages },
      })
    expect((await set(-1)).statusCode).toBe(400)
    expect((await set(1001)).statusCode).toBe(400)
    try {
      expect((await set(1)).json()).toEqual({ dailyMessages: 1 })
      const adult = await adultWithKey()
      const id = await conversationOf(adult)
      models.answer([...textParts('Un'), ...finishParts()])
      await sseFrames(await post(adult.cookie, id)).events()
      models.answer(null)
      const refused = await post(adult.cookie, id)
      expect(refused.status).toBe(429)
      expect(await refused.json()).toEqual({
        error: { code: 'DAILY_LIMIT', params: { limit: 1 } },
      })
      // Nothing was sent to the provider, nor stored.
      expect((await detail(adult.cookie, id)).messages).toHaveLength(2)

      // Lowered during a turn: the turn ends with an explicit event.
      await set(2)
      const calling = models.nextCall()
      const response = await post(adult.cookie, id)
      const call = await calling
      call.push(...textParts('Presque'))
      await set(1)
      expect(await call.aborted).toBe('limit')
      expect((await sseFrames(response).events()).at(-1)).toMatchObject({
        type: 'end',
        message: {
          status: 'STOPPED',
          failure: 'DAILY_LIMIT',
          content: 'Presque',
        },
      })
    } finally {
      await set(50)
    }
  })
})

describe('provider errors', () => {
  const apiError = (statusCode: number) =>
    new APICallError({
      message: `Provider said no to ${fakeKey}`,
      url: 'https://api.anthropic.com/v1/messages',
      requestBodyValues: { apiKey: fakeKey },
      statusCode,
      responseHeaders: { 'x-api-key': fakeKey },
      responseBody: `{"error":"${fakeKey}"}`,
      isRetryable: false,
    })

  it.each([
    [401, 'KEY_REFUSED'],
    [403, 'KEY_REFUSED'],
    [429, 'PROVIDER_BUSY'],
    [529, 'PROVIDER_BUSY'],
    [500, 'PROVIDER_ERROR'],
  ])('tells a %i as %s, never the raw error', async (status, failure) => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    models.failNext(apiError(status))
    const response = await post(adult.cookie, id)
    const body = await response.text()
    expect(body).toContain(`"failure":"${failure}"`)
    expect(body).toContain('"status":"FAILED"')
    expect(body).not.toContain('Provider said no')
    expect(body).not.toContain(fakeKey)
  })

  it('keeps the text before an overload in the middle of the stream', async () => {
    const adult = await adultWithKey()
    const id = await conversationOf(adult)
    const calling = models.nextCall()
    const response = await post(adult.cookie, id)
    const call = await calling
    call.push(...textParts('Début'), {
      type: 'error',
      error: Object.assign(new Error('Overloaded'), { statusCode: 529 }),
    })
    call.close()
    expect((await sseFrames(response).events()).at(-1)).toMatchObject({
      message: { content: 'Début', status: 'FAILED', failure: 'PROVIDER_BUSY' },
    })
  })

  it('never writes the key nor the conversation in the logs', () => {
    const all = logs.join('')
    expect(all).toContain('Assistant turn ended')
    expect(all).toContain('"inputTokens":21')
    expect(all).toContain('Assistant provider failed')
    expect(all).not.toContain(fakeKey)
    expect(all).not.toContain(secretText)
    expect(all).not.toContain('Bonjour **à** toi')
    expect(all).not.toContain('Provider said no')
  })
})

describe('failures of the record', () => {
  const failing = {
    usage: false,
    finish: false,
    /** Holds the preparation of a turn until it resolves. */
    hold: null as Promise<void> | null,
    reached: () => {},
  }
  const failingLogs: string[] = []
  const failingModels = simulatedModels()
  let other: Harness
  let otherBase: string

  beforeAll(async () => {
    other = await createHarness(
      (database) => ({
        keyring: {
          repository: database.credentials,
          sealer,
          verify: async () => 'valid' as const,
        },
        agent: {
          repository: {
            ...database.agent,
            // Turns left streaming by a previous run.
            failInterrupted: async () => 2,
            dailyLimit: async () => {
              const hold = failing.hold
              if (hold) {
                failing.reached()
                await hold
              }
              return database.agent.dailyLimit()
            },
            usedSince: ((
              ...args: Parameters<typeof database.agent.usedSince>
            ) =>
              failing.usage
                ? Promise.reject(new Error('busy'))
                : database.agent.usedSince(
                    ...args,
                  )) as typeof database.agent.usedSince,
            finishTurn: (
              ...args: Parameters<typeof database.agent.finishTurn>
            ) =>
              failing.finish
                ? Promise.reject(new Error('busy'))
                : database.agent.finishTurn(...args),
          },
          models: failingModels.factory,
          flushMs: 5,
          heartbeatMs: 20,
        },
      }),
      [origin],
      failingLogs,
    )
    otherBase = await other.app.listen({ port: 0, host: '127.0.0.1' })
  })

  afterAll(() => other?.close())

  it('tells the turns interrupted, a failed check and a turn not recorded', async () => {
    expect(failingLogs.join('')).toContain('Assistant turns interrupted')
    const adult = await other.signIn('PARENT', { operator: false })
    const credentialId = await storeCredential(
      other.database,
      sealer,
      adult.id,
      { key: fakeKey },
    )
    const created = await other.send('POST', '/agent/conversations', {
      cookie: adult.cookie,
      payload: { credentialId, model: 'claude-sonnet-5-6' },
    })
    const calling = failingModels.nextCall()
    const response = await fetch(
      `${otherBase}/api/v1/agent/conversations/${created.json<{ id: string }>().id}/messages`,
      {
        method: 'POST',
        headers: {
          cookie: adult.cookie,
          origin,
          connection: 'close',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ content: secretText }),
      },
    )
    const call = await calling
    // The limit cannot be read: the turn goes on, the cause is logged.
    failing.usage = true
    await expect
      .poll(() => failingLogs.join(''))
      .toContain('Assistant stream check failed')
    failing.usage = false
    // The end cannot be stored: the stream closes without its end.
    failing.finish = true
    call.push(...textParts('ok'), ...finishParts())
    call.close()
    const received = await sseFrames(response).events()
    // The end tells the turn interrupted, as REST does.
    expect(received.map(({ type }) => type)).toEqual(['start', 'delta', 'end'])
    expect(received[2]).toMatchObject({
      message: { status: 'FAILED', failure: 'INTERRUPTED', content: 'ok' },
    })
    failing.finish = false
    expect(failingLogs.join('')).toContain('Assistant turn not recorded')
    expect(failingLogs.join('')).not.toContain(fakeKey)
  })

  // Bug: a client gone before the stream opened left the turn running.
  it('stops a turn whose client left while it was prepared', async () => {
    const adult = await other.signIn('PARENT', { operator: false })
    const credentialId = await storeCredential(
      other.database,
      sealer,
      adult.id,
      { key: fakeKey },
    )
    const id = (
      await other.send('POST', '/agent/conversations', {
        cookie: adult.cookie,
        payload: { credentialId, model: 'claude-sonnet-5-6' },
      })
    ).json<{ id: string }>().id
    let release = () => {}
    failing.hold = new Promise((resolve) => (release = resolve))
    const reached = new Promise<void>((resolve) => (failing.reached = resolve))
    const controller = new AbortController()
    const posting = fetch(
      `${otherBase}/api/v1/agent/conversations/${id}/messages`,
      {
        method: 'POST',
        headers: {
          cookie: adult.cookie,
          origin,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ content: secretText }),
        signal: controller.signal,
      },
    ).catch(() => null)
    await reached
    controller.abort()
    await posting
    // The server sees the socket closed before it opens the stream.
    await new Promise((resolve) => setTimeout(resolve, 50))
    failing.hold = null
    release()
    await expect
      .poll(async () => (await other.database.agent.messages(id)).at(-1))
      .toMatchObject({
        role: 'ASSISTANT',
        status: 'STOPPED',
        failure: 'DISCONNECTED',
      })
    failingModels.forget()
  })

  it('ends the open streams when the API closes', async () => {
    const adult = await other.signIn('PARENT', { operator: false })
    const credentialId = await storeCredential(
      other.database,
      sealer,
      adult.id,
      { key: fakeKey },
    )
    const created = await other.send('POST', '/agent/conversations', {
      cookie: adult.cookie,
      payload: { credentialId, model: 'claude-sonnet-5-6' },
    })
    const id = created.json<{ id: string }>().id
    const calling = failingModels.nextCall()
    const response = await fetch(
      `${otherBase}/api/v1/agent/conversations/${id}/messages`,
      {
        method: 'POST',
        headers: {
          cookie: adult.cookie,
          origin,
          connection: 'close',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ content: secretText }),
      },
    )
    await calling
    const closing = other.app.close()
    // The stream is cut: the turn is told interrupted in the base.
    await expect(response.text()).rejects.toThrow()
    await closing
    const messages = await other.database.agent.messages(id)
    expect(messages.at(-1)).toMatchObject({
      status: 'FAILED',
      failure: 'INTERRUPTED',
    })
  })
})
