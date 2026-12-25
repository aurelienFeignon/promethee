import type { ServerResponse } from 'node:http'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  agentConversationDetailSchema,
  agentConversationSchema,
  agentConversationsSchema,
  agentMessageInputSchema,
  agentSettingsSchema,
  agentUsageSchema,
  errorSchema,
  newAgentConversationSchema,
} from '@promethee/contracts'
import type { AgentStreamEvent } from '@promethee/contracts'
import type { AgentRepository } from '@promethee/database'
import { resolveLocale } from '@promethee/i18n/locales'
import type { Actor } from '../access/access.js'
import type { Authenticated } from '../auth/routes.js'
import type { Refusal } from './service.js'
import { createAgentService } from './service.js'
import type { AgentServiceOptions } from './service.js'

/** What the API gives the assistant, besides the keyring. */
export interface AgentOptions {
  repository: AgentRepository
  models: AgentServiceOptions['models']
  turnTimeoutMs?: number
  flushMs?: number
  /** Delay between two comments, and checks of the session, of a stream. */
  heartbeatMs?: number
}

interface Options
  extends
    AgentOptions,
    Pick<AgentServiceOptions, 'credentials' | 'sealer' | 'notify'> {
  authOf: (request: FastifyRequest) => Authenticated
  /** The account read again, null once its session or key is gone. */
  currentActor: (request: FastifyRequest) => Promise<Actor | null>
}

const fail = (reply: FastifyReply, { status, code, params }: Refusal) =>
  reply.status(status).send({ error: { code, ...(params && { params }) } })

const refusals = {
  400: errorSchema,
  401: errorSchema,
  403: errorSchema,
  404: errorSchema,
  409: errorSchema,
  429: errorSchema,
}

const isRefusal = (value: unknown): value is Refusal =>
  typeof value === 'object' && value !== null && 'refused' in value

/**
 * Conversation of an adult with the assistant (ADR 0006, T3) and the
 * operator's daily limit. A turn answers with a stream of its own
 * (ADR 0002 amended), closed at the end of the turn, at the stop, at the
 * loss of the right or of the session; the bus only learns that it ended.
 */
export const agentRoutes: FastifyPluginAsync<Options> = async (
  instance,
  {
    repository,
    credentials,
    sealer,
    models,
    notify,
    authOf,
    currentActor,
    turnTimeoutMs,
    flushMs,
    heartbeatMs = 25_000,
  },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const service = createAgentService({
    repository,
    credentials,
    sealer,
    models,
    notify,
    log: instance.log,
    turnTimeoutMs,
    flushMs,
  })
  const streams = new Set<ServerResponse>()

  // No turn outlives the API: the ones left by a stop are told so.
  app.addHook('onReady', async () => {
    const interrupted = await repository.failInterrupted()
    if (interrupted)
      instance.log.warn({ interrupted }, 'Assistant turns interrupted')
  })
  app.addHook('preClose', async () => {
    service.stopAll()
    for (const response of streams) response.destroy()
  })

  const actorOf = (request: FastifyRequest) => authOf(request).actor
  const params = z.object({ id: z.uuid() })

  app.get(
    '/agent/conversations',
    { schema: { response: { 200: agentConversationsSchema, ...refusals } } },
    (request) => service.listConversations(actorOf(request)),
  )

  app.post(
    '/agent/conversations',
    {
      schema: {
        body: newAgentConversationSchema,
        response: { 201: agentConversationSchema, ...refusals },
      },
    },
    async (request, reply) => {
      const created = await service.createConversation(
        actorOf(request),
        request.body,
      )
      if (isRefusal(created)) return fail(reply, created)
      return reply.status(201).send(created)
    },
  )

  app.get(
    '/agent/conversations/:id',
    {
      schema: {
        params,
        response: { 200: agentConversationDetailSchema, ...refusals },
      },
    },
    async (request, reply) => {
      const found = await service.conversation(
        actorOf(request),
        request.params.id,
      )
      if (isRefusal(found)) return fail(reply, found)
      return found
    },
  )

  app.delete(
    '/agent/conversations/:id',
    { schema: { params, response: { 204: z.undefined(), ...refusals } } },
    async (request, reply) => {
      const refused = await service.deleteConversation(
        actorOf(request),
        request.params.id,
      )
      if (refused) return fail(reply, refused)
      return reply.status(204).send()
    },
  )

  app.post(
    '/agent/conversations/:id/stop',
    { schema: { params, response: { 204: z.undefined(), ...refusals } } },
    async (request, reply) => {
      const refused = await service.stop(actorOf(request), request.params.id)
      if (refused) return fail(reply, refused)
      return reply.status(204).send()
    },
  )

  app.get(
    '/agent/usage',
    { schema: { response: { 200: agentUsageSchema, ...refusals } } },
    (request) => service.usage(actorOf(request)),
  )

  app.post(
    '/agent/conversations/:id/messages',
    {
      bodyLimit: 64 * 1024,
      schema: {
        params,
        body: agentMessageInputSchema,
        response: refusals,
      },
    },
    async (request, reply) => {
      const actor = actorOf(request)
      // The events wait for the stream to open, then go out in order.
      let response: ServerResponse | null = null
      const queued: AgentStreamEvent[] = []
      const send = (event: AgentStreamEvent) => {
        if (!response) queued.push(event)
        else if (!response.writableEnded)
          response.write(`data: ${JSON.stringify(event)}\n\n`)
      }
      const turn = await service.startTurn(
        actor,
        request.params.id,
        request.body.content,
        {
          locale: resolveLocale(request.headers['accept-language']),
          onDelta: (text) => send({ type: 'delta', text }),
        },
      )
      if (turn.refused) return fail(reply, turn)

      reply.hijack()
      const raw = reply.raw
      streams.add(raw)
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })
      response = raw
      send({
        type: 'start',
        userMessage: turn.userMessage,
        assistantMessage: turn.assistantMessage,
      })
      for (const event of queued.splice(0)) send(event)

      let ended = false
      // The connection closed before the end: the turn stops at the provider.
      raw.once('close', () => {
        streams.delete(raw)
        if (!ended) turn.abort('disconnected')
      })
      // A comment keeps the proxies open; the account, its right and the
      // daily limit are read again at each tick.
      const heartbeat = setInterval(() => {
        if (!raw.writableEnded) raw.write(': ping\n\n')
        void currentActor(request)
          .then(async (current) => {
            if (!current || !service.mayConverse(current)) turn.abort('access')
            else if (await service.overLimit(current)) turn.abort('limit')
          })
          .catch((error: unknown) =>
            request.log.warn(
              { cause: (error as Error).name },
              'Assistant stream check failed',
            ),
          )
      }, heartbeatMs)
      try {
        send({ type: 'end', message: await turn.done })
      } catch (error) {
        request.log.error({ err: error }, 'Assistant turn not recorded')
      } finally {
        ended = true
        clearInterval(heartbeat)
        raw.end()
      }
    },
  )

  app.get(
    '/settings/agent',
    { schema: { response: { 200: agentSettingsSchema, ...refusals } } },
    async () => ({ dailyMessages: await repository.dailyLimit() }),
  )

  app.put(
    '/settings/agent',
    {
      schema: {
        body: agentSettingsSchema,
        response: { 200: agentSettingsSchema, ...refusals },
      },
    },
    async (request) => ({
      dailyMessages: await repository.setDailyLimit(
        request.body.dailyMessages,
        new Date(),
      ),
    }),
  )
}
