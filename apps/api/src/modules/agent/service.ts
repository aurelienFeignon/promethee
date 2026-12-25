import { randomUUID } from 'node:crypto'
import { isStepCount, streamText } from 'ai'
import type { ModelMessage } from 'ai'
import { isAgentModel, maxAgentTurns } from '@promethee/contracts'
import type {
  AgentFailure,
  AgentMessage,
  AgentModel,
  ApiErrorCode,
} from '@promethee/contracts'
import type {
  AgentRepository,
  CredentialsRepository,
} from '@promethee/database'
import { can, isAdult } from '../access/access.js'
import type { Actor } from '../access/access.js'
import type { Sealer } from '../keyring/sealing.js'
import type { ModelFactory } from './models.js'

/** Steps of an adult's turn (ADR 0006): without tools, one is used. */
export const adultSteps = 8
export const turnTimeoutMs = 60_000
export const maxOutputTokens = 4096
/** Least delay between two saves of a streaming message. */
export const flushEveryMs = 500

/** Why a turn is stopped before its end. */
export type AbortReason =
  | 'stopped'
  | 'disconnected'
  | 'timeout'
  | 'access'
  | 'limit'
  | 'deleted'
  | 'shutdown'

const endings: Record<
  AbortReason,
  { status: 'STOPPED' | 'FAILED'; failure: AgentFailure | null }
> = {
  stopped: { status: 'STOPPED', failure: null },
  deleted: { status: 'STOPPED', failure: null },
  disconnected: { status: 'STOPPED', failure: 'DISCONNECTED' },
  access: { status: 'STOPPED', failure: 'ACCESS_LOST' },
  limit: { status: 'STOPPED', failure: 'DAILY_LIMIT' },
  timeout: { status: 'FAILED', failure: 'PROVIDER_TIMEOUT' },
  shutdown: { status: 'FAILED', failure: 'INTERRUPTED' },
}

/** A refusal before any call to the provider, as the route answers it. */
export interface Refusal {
  refused: true
  status: 400 | 403 | 404 | 409 | 429
  code: ApiErrorCode
  params?: Record<string, number>
}

const refuse = (
  status: Refusal['status'],
  code: ApiErrorCode,
  params?: Refusal['params'],
): Refusal => ({ refused: true, status, code, ...(params && { params }) })

/** The logger of the application: identifiers and counts, never text. */
export interface AgentLog {
  info: (details: Record<string, unknown>, message: string) => void
  warn: (details: Record<string, unknown>, message: string) => void
}

export interface AgentServiceOptions {
  repository: AgentRepository
  credentials: Pick<CredentialsRepository, 'findOwned' | 'findSealed'>
  /** Null without `AI_KEYRING_FILE`: no turn may run. */
  sealer: Sealer | null
  models: ModelFactory
  /** Publishes `agent.message.completed` on the bus, identifiers only. */
  notify: (event: {
    conversationId: string
    messageId: string
    by: string
  }) => void
  log: AgentLog
  now?: () => Date
  turnTimeoutMs?: number
  flushMs?: number
}

type Message = Awaited<ReturnType<AgentRepository['messages']>>[number]

export const serializeMessage = (message: Message): AgentMessage => ({
  id: message.id,
  role: message.role,
  content: message.content,
  status: message.status,
  failure: (message.failure as AgentFailure | null) ?? null,
  inputTokens: message.inputTokens,
  outputTokens: message.outputTokens,
  createdAt: message.createdAt.toISOString(),
})

type Conversation = Awaited<
  ReturnType<AgentRepository['listConversations']>
>[number]

export const serializeConversation = (conversation: Conversation) => ({
  id: conversation.id,
  credentialId: conversation.credentialId,
  model: conversation.model,
  title: conversation.title,
  createdAt: conversation.createdAt.toISOString(),
  updatedAt: conversation.updatedAt.toISOString(),
})

/** Midnight UTC of `now`: the daily limit starts again then. */
export const dayStart = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

/**
 * The clear reason of a provider error, read from its HTTP status only:
 * the error itself, which may quote the request, is never kept.
 */
export function failureOf(error: unknown): {
  failure: AgentFailure
  cause: string
} {
  const inner =
    error && typeof error === 'object' && 'lastError' in error
      ? error.lastError
      : error
  const status =
    inner && typeof inner === 'object' && 'statusCode' in inner
      ? Number(inner.statusCode)
      : undefined
  const cause = status
    ? `HTTP ${status}`
    : inner instanceof Error
      ? inner.name
      : 'unknown'
  if (status === 401 || status === 403) return { failure: 'KEY_REFUSED', cause }
  if (status === 429 || status === 503 || status === 529)
    return { failure: 'PROVIDER_BUSY', cause }
  return { failure: 'PROVIDER_ERROR', cause }
}

const instructions = {
  fr: [
    'Tu es l’assistant de l’atelier Prométhée : un programme, pas une personne. Ne te donne ni prénom ni personnalité.',
    'Tu aides un adulte à préparer des activités de fabrication en famille : CAO avec FreeCAD ou OpenSCAD, impression 3D, électronique en très basse tension (Arduino, KiCad).',
    'Réponds en français, brièvement, en Markdown simple : paragraphes, listes, gras, italique, code. Pas de HTML ni d’image. Ne donne de liens que vers la documentation officielle des outils.',
    'Tu peux te tromper : dis-le quand tu n’es pas sûr. Ne dis jamais qu’un geste est sûr ; renvoie aux consignes du fabricant et à la vigilance de l’adulte.',
  ].join('\n'),
  en: [
    'You are the assistant of the Prométhée workshop: a program, not a person. Give yourself neither a name nor a personality.',
    'You help an adult prepare making activities for the family: CAD with FreeCAD or OpenSCAD, 3D printing, extra-low-voltage electronics (Arduino, KiCad).',
    'Answer in English, briefly, in simple Markdown: paragraphs, lists, bold, italics, code. No HTML nor image. Only link to the official documentation of the tools.',
    'You can be wrong: say so when you are not sure. Never say that a gesture is safe; refer to the maker’s instructions and to the adult’s care.',
  ].join('\n'),
}

/** The previous messages, as the model reads them. */
function history(messages: Message[]): ModelMessage[] {
  return messages.flatMap((message): ModelMessage[] => {
    if (message.role === 'USER')
      return [{ role: 'user', content: message.content }]
    return message.content
      ? [{ role: 'assistant', content: message.content }]
      : []
  })
}

/** A turn under way, as the route drives it. */
export interface Turn {
  refused?: false
  userMessage: AgentMessage
  assistantMessage: AgentMessage
  /** Resolves with the final assistant message, once it is stored. */
  done: Promise<AgentMessage>
  abort: (reason: AbortReason) => void
  /**
   * Hands the pieces of text to `onDelta`, those received before first:
   * the route listens once its stream is open.
   */
  listen: (onDelta: (text: string) => void) => void
}

/**
 * Agent of the adult (ADR 0006, T3), independent of Fastify: a guard (the
 * account, its key, the daily limit), a bounded loop without tools, then
 * the record of the message, of its usage and of a bus notice without
 * text. One turn at a time per conversation, in memory: the API runs as a
 * single instance (ADR 0002).
 */
export function createAgentService({
  repository,
  credentials,
  sealer,
  models,
  notify,
  log,
  now = () => new Date(),
  turnTimeoutMs: timeoutMs = turnTimeoutMs,
  flushMs = flushEveryMs,
}: AgentServiceOptions) {
  /** Turns under way, by conversation. */
  const running = new Map<string, Turn['abort']>()

  const mayConverse = (actor: Actor) => isAdult(actor) && can(actor, 'ai.chat')

  async function owned(actor: Actor, id: string) {
    if (!mayConverse(actor)) return refuse(403, 'FORBIDDEN')
    return (
      (await repository.findConversation(id, actor.id)) ??
      refuse(404, 'NOT_FOUND')
    )
  }

  async function used(ownerId: string) {
    return repository.usedSince(ownerId, dayStart(now()))
  }

  async function startTurn(
    actor: Actor,
    conversationId: string,
    content: string,
    { locale }: { locale: 'fr' | 'en' },
  ): Promise<Refusal | Turn> {
    const conversation = await owned(actor, conversationId)
    if ('refused' in conversation) return conversation
    if (!sealer) return refuse(409, 'FEATURE_UNAVAILABLE')
    if (!isAgentModel(conversation.model)) return refuse(400, 'INVALID_REQUEST')
    const model: AgentModel = conversation.model
    if (conversation.turns >= maxAgentTurns)
      return refuse(409, 'CONVERSATION_FULL', { limit: maxAgentTurns })
    if (running.has(conversationId)) return refuse(409, 'TURN_IN_PROGRESS')
    // Held from here, before any other wait: a second turn is refused.
    const controller = new AbortController()
    let reason: AbortReason | null = null
    const abort = (why: AbortReason) => {
      if (reason) return
      reason = why
      controller.abort(why)
    }
    running.set(conversationId, abort)
    let started = false
    try {
      const sealed =
        conversation.credentialId &&
        (await credentials.findSealed(conversation.credentialId, actor.id))
      if (!sealed) return refuse(409, 'CREDENTIAL_MISSING')
      let apiKey: string
      try {
        apiKey = sealer.open(
          {
            id: conversation.credentialId!,
            ownerId: actor.id,
            provider: sealed.provider,
          },
          sealed,
        )
      } catch (error) {
        log.warn(
          { conversationId, cause: (error as Error).name },
          'Provider key not opened',
        )
        return refuse(409, 'CREDENTIAL_MISSING')
      }
      const previous = await repository.messages(conversationId)
      const limit = await repository.dailyLimit()
      const at = now()
      const ids = {
        usage: randomUUID(),
        user: randomUUID(),
        assistant: randomUUID(),
      }
      const begun = await repository.beginTurn({
        conversationId,
        ownerId: actor.id,
        model,
        content,
        limit,
        since: dayStart(at),
        now: at,
        ids,
      })
      if (!begun) return refuse(429, 'DAILY_LIMIT', { limit })
      started = true
      // Pieces of text that came before the route listened.
      const early: string[] = []
      let listener: ((text: string) => void) | null = null
      const done = run({
        actor,
        conversationId,
        model,
        messages: [
          ...history(previous),
          { role: 'user', content: begun.userMessage.content },
        ],
        modelOf: () => models(apiKey, model),
        locale,
        signal: controller.signal,
        reasonOf: () => reason,
        abort,
        onDelta: (text) => {
          if (listener) listener(text)
          else early.push(text)
        },
        ids,
        initial: serializeMessage(begun.assistantMessage),
      }).finally(() => running.delete(conversationId))
      return {
        userMessage: serializeMessage(begun.userMessage),
        assistantMessage: serializeMessage(begun.assistantMessage),
        done,
        abort,
        listen: (onDelta) => {
          for (const text of early.splice(0)) onDelta(text)
          listener = onDelta
        },
      }
    } finally {
      if (!started) running.delete(conversationId)
    }
  }

  /** The loop of one turn, then its record. */
  async function run({
    actor,
    conversationId,
    model,
    messages,
    modelOf,
    locale,
    signal,
    reasonOf,
    abort,
    onDelta,
    ids,
    initial,
  }: {
    actor: Actor
    conversationId: string
    model: AgentModel
    messages: ModelMessage[]
    modelOf: () => ReturnType<ModelFactory>
    locale: 'fr' | 'en'
    signal: AbortSignal
    reasonOf: () => AbortReason | null
    abort: (reason: AbortReason) => void
    onDelta: (text: string) => void
    ids: { usage: string; assistant: string }
    initial: AgentMessage
  }): Promise<AgentMessage> {
    const deadline = setTimeout(() => abort('timeout'), timeoutMs)
    let text = ''
    let writing: Promise<unknown> = Promise.resolve()
    let pending: NodeJS.Timeout | undefined
    let error: { failure: AgentFailure; cause: string } | null = null
    let tokens: { input: number | null; output: number | null } = {
      input: null,
      output: null,
    }
    // The text is saved by pieces: after a cut, REST shows it partial.
    const flush = () => {
      pending = undefined
      const snapshot = text
      writing = writing.then(() =>
        repository
          .saveProgress(ids.assistant, snapshot)
          .catch((cause: unknown) =>
            log.warn(
              { conversationId, cause: (cause as Error).name },
              'Assistant progress not saved',
            ),
          ),
      )
    }
    try {
      const result = streamText({
        model: modelOf(),
        instructions: instructions[locale],
        messages,
        stopWhen: isStepCount(adultSteps),
        maxOutputTokens,
        maxRetries: 0,
        abortSignal: signal,
        // The error is read below from its status only: never printed.
        onError: () => undefined,
      })
      for await (const part of result.fullStream) {
        if (part.type === 'text-delta' && part.text) {
          text += part.text
          onDelta(part.text)
          pending ??= setTimeout(flush, flushMs)
        } else if (part.type === 'error') error ??= failureOf(part.error)
        else if (part.type === 'finish')
          tokens = {
            input: part.totalUsage.inputTokens ?? null,
            output: part.totalUsage.outputTokens ?? null,
          }
      }
    } catch (thrown) {
      error ??= failureOf(thrown)
    } finally {
      clearTimeout(deadline)
      clearTimeout(pending)
    }
    await writing
    const reason = reasonOf()
    const ending = reason
      ? endings[reason]
      : error
        ? { status: 'FAILED' as const, failure: error.failure }
        : { status: 'COMPLETE' as const, failure: null }
    if (error && !reason)
      log.warn(
        { conversationId, cause: error.cause },
        'Assistant provider failed',
      )
    const finished = await repository.finishTurn({
      messageId: ids.assistant,
      usageId: ids.usage,
      conversationId,
      content: text,
      ...ending,
      inputTokens: tokens.input,
      outputTokens: tokens.output,
      now: now(),
    })
    // The usage journal of the application: identifiers and counts only.
    log.info(
      {
        conversationId,
        messageId: ids.assistant,
        model,
        status: ending.status,
        failure: ending.failure,
        inputTokens: tokens.input,
        outputTokens: tokens.output,
      },
      'Assistant turn ended',
    )
    if (!finished)
      // Deleted meanwhile: nothing left to tell on the bus.
      return {
        ...initial,
        content: text,
        ...ending,
        inputTokens: tokens.input,
        outputTokens: tokens.output,
      }
    notify({ conversationId, messageId: ids.assistant, by: actor.id })
    return serializeMessage(finished)
  }

  return {
    mayConverse,
    /** Turns used today against the operator's daily limit. */
    async usage(actor: Actor) {
      const [count, limit] = await Promise.all([
        used(actor.id),
        repository.dailyLimit(),
      ])
      return { used: count, limit }
    },
    /** The limit fell under the turns used today: a turn under way stops. */
    async overLimit(actor: Actor) {
      const [count, limit] = await Promise.all([
        used(actor.id),
        repository.dailyLimit(),
      ])
      return count > limit
    },
    async listConversations(actor: Actor) {
      return (await repository.listConversations(actor.id)).map(
        serializeConversation,
      )
    },
    async conversation(actor: Actor, id: string) {
      const found = await owned(actor, id)
      if ('refused' in found) return found
      const messages = await repository.messages(id)
      return {
        ...serializeConversation(found),
        messages: messages.map(serializeMessage),
      }
    },
    async createConversation(
      actor: Actor,
      { credentialId, model }: { credentialId: string; model: AgentModel },
    ) {
      if (!mayConverse(actor)) return refuse(403, 'FORBIDDEN')
      if (!sealer) return refuse(409, 'FEATURE_UNAVAILABLE')
      // Another adult's key answers as a missing one.
      if (!(await credentials.findOwned(credentialId, actor.id)))
        return refuse(404, 'NOT_FOUND')
      return serializeConversation(
        await repository.createConversation({
          id: randomUUID(),
          ownerId: actor.id,
          credentialId,
          model,
          now: now(),
        }),
      )
    },
    /** Deletes a conversation on request, stopping its turn first. */
    async deleteConversation(actor: Actor, id: string) {
      const found = await owned(actor, id)
      if ('refused' in found) return found
      running.get(id)?.('deleted')
      await repository.deleteConversation(id, actor.id)
      return null
    },
    /** Stops the turn under way at the provider; nothing when none runs. */
    async stop(actor: Actor, id: string) {
      const found = await owned(actor, id)
      if ('refused' in found) return found
      running.get(id)?.('stopped')
      return null
    },
    startTurn,
    /** Stops every turn, as the API closes. */
    stopAll() {
      for (const abort of running.values()) abort('shutdown')
    },
    /** Whether a turn of this conversation is under way. */
    isRunning: (id: string) => running.has(id),
  }
}

export type AgentService = ReturnType<typeof createAgentService>
