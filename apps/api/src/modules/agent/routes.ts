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
  newAgentConversationSchema,
  parentCodeAttemptSchema,
  planDecisionResultSchema,
  planDecisionSchema,
  planProposalsSchema,
} from '@promethee/contracts'
import type { AgentStreamEvent } from '@promethee/contracts'
import type { AgentRepository, PlansRepository } from '@promethee/database'
import { resolveLocale } from '@promethee/i18n/locales'
import type { Actor } from '../access/access.js'
import type { Authenticated } from '../auth/routes.js'
import { eventStreams } from '../events/stream.js'
import { errorResponses, sendError } from '../replies.js'
import type { Refusal } from './service.js'
import { createAgentService, isRefusal } from './service.js'
import type { AgentServiceOptions } from './service.js'
import { createPlanService } from './plans.js'
import type { PlanSources } from './plans.js'
import type { ToolSources } from './tools.js'
import { printRoutes } from '../print/routes.js'
import type { PrintOptions } from '../print/routes.js'

/** What the API gives the assistant, besides the keyring. */
export interface AgentOptions {
  repository: AgentRepository
  models: AgentServiceOptions['models']
  turnTimeoutMs?: number
  flushMs?: number
  /** Delay between two comments, and checks of the session, of a stream. */
  heartbeatMs?: number
  /** The proposals of plans (T6); without them, no plan is proposed. */
  plans?: PlansRepository
}

interface Options
  extends
    AgentOptions,
    Pick<
      AgentServiceOptions,
      'credentials' | 'accounts' | 'sealer' | 'notify'
    > {
  /** The sources of the tools, and of the plans of projects (T6). */
  tools?: Omit<ToolSources, 'plans' | 'projects' | 'curriculum'> & {
    projects: ToolSources['projects'] & PlanSources['projects']
    curriculum: ToolSources['curriculum'] & PlanSources['curriculum']
  }
  authOf: (request: FastifyRequest) => Authenticated
  /** The account read again, null once its session or key is gone. */
  currentActor: (request: FastifyRequest) => Promise<Actor | null>
  /**
   * Called on each change of access (a right, a key, a link): the turns
   * under way are checked again at once (T5).
   */
  onAccessChange?: (listener: (accountId?: string) => void) => void
  /**
   * The print slip and the journal « who started » (T8): the files of the
   * library and the record of the prints; without them, no slip.
   */
  print?: Pick<PrintOptions, 'artifacts' | 'accounts'>
  /** Publishes `task.changed` for a task a decision on a plan created. */
  notifyTask?: (
    request: FastifyRequest,
    task: { projectId: string; taskId: string; version: number },
  ) => void
}

const fail = (
  reply: FastifyReply,
  { status, code, params, retryAfter }: Refusal,
) => {
  if (retryAfter !== undefined) reply.header('Retry-After', retryAfter)
  return sendError(reply, status, code, params)
}

const refusals = errorResponses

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
    accounts,
    sealer,
    models,
    tools,
    notify,
    authOf,
    currentActor,
    onAccessChange,
    notifyTask,
    plans,
    print,
    turnTimeoutMs,
    flushMs,
    heartbeatMs = 25_000,
  },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  // One plan service, for the tool and for the card « À valider » (T6).
  const planService =
    plans && tools
      ? createPlanService({
          sources: {
            plans,
            projects: tools.projects,
            curriculum: tools.curriculum,
          },
        })
      : undefined
  const service = createAgentService({
    repository,
    credentials,
    accounts,
    sealer,
    models,
    tools: tools && { ...tools, plans: planService },
    notify,
    log: instance.log,
    turnTimeoutMs,
    flushMs,
  })
  // No turn outlives the API: the ones left by a stop are told so.
  app.addHook('onReady', async () => {
    const interrupted = await repository.failInterrupted()
    if (interrupted)
      instance.log.warn({ interrupted }, 'Assistant turns interrupted')
  })
  // Before the streams are destroyed: a turn ends as interrupted, not cut.
  app.addHook('preClose', async () => service.stopAll())
  const streams = eventStreams(instance)
  // Each check catches its own failure: nothing to wait for here.
  onAccessChange?.((accountId) => void service.recheckAll(accountId))

  const actorOf = (request: FastifyRequest) => authOf(request).actor
  /** The sign-in of the request, for a child's session (T5). */
  const sessionOf = (request: FastifyRequest) => ({
    credential: authOf(request).credential,
    address: request.ip,
  })
  const params = z.object({ id: z.uuid() })
  const childParams = z.object({ childId: z.uuid() })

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
        sessionOf(request),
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
        sessionOf(request),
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
      const turn = await service.startTurn(
        actor,
        request.params.id,
        request.body.content,
        {
          locale: resolveLocale(request.headers['accept-language']),
          context: request.body.context,
          session: sessionOf(request),
          readActor: () => currentActor(request),
        },
      )
      if (isRefusal(turn)) return fail(reply, turn)

      let ended = false
      const stream = streams.open(reply, {
        heartbeatMs,
        // The account, its right and the daily limit, read again.
        onTick: () => void turn.recheck(() => currentActor(request)),
        // The connection closed before the end: the turn stops at the
        // provider.
        onClose: () => {
          if (!ended) turn.abort('disconnected')
        },
      })
      const send = (event: AgentStreamEvent) => stream.send(event)
      send({
        type: 'start',
        userMessage: turn.userMessage,
        assistantMessage: turn.assistantMessage,
      })
      turn.listen(send)
      // The final message, or the turn told interrupted when its end
      // could not be stored.
      const message = await turn.done
      ended = true
      send({ type: 'end', message })
      stream.end()
    },
  )

  // A child's conversations, read by its guardians (ADR 0003, « Journal »):
  // the access hook has checked the link to the child.
  app.get(
    '/children/:childId/agent/conversations',
    {
      schema: {
        params: childParams,
        response: { 200: agentConversationsSchema, ...refusals },
      },
    },
    (request) => service.childConversations(request.params.childId),
  )

  app.get(
    '/children/:childId/agent/conversations/:id',
    {
      schema: {
        params: childParams.extend(params.shape),
        response: { 200: agentConversationDetailSchema, ...refusals },
      },
    },
    async (request, reply) => {
      const found = await service.childConversation(
        request.params.childId,
        request.params.id,
      )
      if (isRefusal(found)) return fail(reply, found)
      return found
    },
  )

  app.delete(
    '/children/:childId/agent/conversations/:id',
    {
      schema: {
        params: childParams.extend(params.shape),
        response: { 204: z.undefined(), ...refusals },
      },
    },
    async (request, reply) => {
      const refused = await service.deleteChildConversation(
        request.params.childId,
        request.params.id,
      )
      if (refused) return fail(reply, refused)
      return reply.status(204).send()
    },
  )

  app.get(
    '/settings/agent',
    { schema: { response: { 200: agentSettingsSchema, ...refusals } } },
    () => service.settings(),
  )

  app.put(
    '/settings/agent',
    {
      schema: {
        body: agentSettingsSchema,
        response: { 200: agentSettingsSchema, ...refusals },
      },
    },
    (request) => service.setDailyLimit(request.body.dailyMessages),
  )

  // The adult of a child confirms a template past its age bounds (T7):
  // its parent code, under the limits of T5. Nothing is kept: the form
  // of the site opens these bounds for the page it is on.
  app.post(
    '/me/parent-code/check',
    {
      bodyLimit: 1024,
      schema: {
        body: z.object({ code: parentCodeAttemptSchema }).strict(),
        response: { 204: z.null(), ...refusals },
      },
    },
    async (request, reply) => {
      const checked = await service.checkParentCode(
        actorOf(request),
        request.body.code,
        sessionOf(request),
      )
      if (isRefusal(checked)) return fail(reply, checked)
      return reply.status(204).send(null)
    },
  )

  // The print slip of a library file (T8), and the adult who says it
  // started the print, with its parent code on the child's account.
  if (print && tools)
    await app.register(printRoutes, {
      ...print,
      curriculum: tools.curriculum,
      authOf,
      checkParentCode: service.checkParentCode,
    })

  // The card « À valider » of a project (ADR 0006, T6): the proposals of
  // plans waiting for the viewer, and their decision, all at once.
  if (!planService || !tools) return
  const projectParams = z.object({ id: z.uuid() })
  const localeOf = (request: FastifyRequest) =>
    resolveLocale(request.headers['accept-language'])

  app.get(
    '/projects/:id/proposals',
    {
      schema: {
        params: projectParams,
        response: { 200: planProposalsSchema, ...refusals },
      },
    },
    async (request, reply) => {
      const { id } = request.params
      if (!(await tools.projects.get(id)))
        return sendError(reply, 404, 'NOT_FOUND')
      return {
        proposals: await planService.list(
          actorOf(request),
          id,
          localeOf(request),
        ),
      }
    },
  )

  app.post(
    '/projects/:id/proposals/:proposalId/decision',
    {
      bodyLimit: 8192,
      schema: {
        params: projectParams.extend({ proposalId: z.uuid() }),
        body: planDecisionSchema,
        response: { 200: planDecisionResultSchema, ...refusals },
      },
    },
    async (request, reply) => {
      const { id, proposalId } = request.params
      const actor = actorOf(request)
      const decided = await planService.decide(
        actor,
        id,
        proposalId,
        request.body,
        {
          locale: localeOf(request),
          // The parent code of a guardian, under the limits of T5.
          confirmAdult: (code) =>
            service.checkParentCode(actor, code, sessionOf(request)),
        },
      )
      if (isRefusal(decided)) return fail(reply, decided)
      for (const task of decided.created)
        notifyTask?.(request, {
          projectId: id,
          taskId: task.id,
          version: task.version,
        })
      return decided
    },
  )
}
