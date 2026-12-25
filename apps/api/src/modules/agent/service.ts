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
import { can } from '../access/access.js'
import type { Actor } from '../access/access.js'
import type { Sealer } from '../keyring/sealing.js'
import type { AgentModels, ProviderFailure } from './models.js'

/** Steps of an adult's turn (ADR 0006): without tools, one is used. */
export const adultSteps = 8
export const turnTimeoutMs = 60_000
export const maxOutputTokens = 4096
/** Least delay between two saves of a streaming message. */
export const flushEveryMs = 500
/** Tries to tell a turn interrupted when its end could not be stored. */
const lastResortTries = 3

/** Why a turn is stopped before its end. */
export type AbortReason =
  'stopped' | 'disconnected' | 'timeout' | 'access' | 'limit' | 'shutdown'

type Ending = {
  status: 'COMPLETE' | 'STOPPED' | 'FAILED'
  failure: AgentFailure | null
}

/** A stop on request and a deletion end the same way. */
const endings: Record<AbortReason, Ending> = {
  stopped: { status: 'STOPPED', failure: null },
  disconnected: { status: 'STOPPED', failure: 'DISCONNECTED' },
  access: { status: 'STOPPED', failure: 'ACCESS_LOST' },
  limit: { status: 'STOPPED', failure: 'DAILY_LIMIT' },
  timeout: { status: 'FAILED', failure: 'PROVIDER_TIMEOUT' },
  shutdown: { status: 'FAILED', failure: 'INTERRUPTED' },
}
const complete: Ending = { status: 'COMPLETE', failure: null }
const interrupted: Ending = { status: 'FAILED', failure: 'INTERRUPTED' }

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

export const isRefusal = (value: unknown): value is Refusal =>
  typeof value === 'object' && value !== null && 'refused' in value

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
  models: AgentModels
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
  /** Delay between two last-resort tries, in milliseconds. */
  retryMs?: number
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

type Conversation = Awaited<ReturnType<AgentRepository['createConversation']>>

export const serializeConversation = (conversation: Conversation) => ({
  id: conversation.id,
  credentialId: conversation.credentialId,
  model: conversation.model,
  createdAt: conversation.createdAt.toISOString(),
  updatedAt: conversation.updatedAt.toISOString(),
})

/** Midnight UTC of `now`: the daily limit starts again then. */
export const dayStart = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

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

/**
 * The previous messages, as the model reads them: an answer cut before
 * any text, or with blanks only, is left out.
 */
function history(messages: Message[]): ModelMessage[] {
  return messages.flatMap((message): ModelMessage[] => {
    if (message.role === 'USER')
      return [{ role: 'user', content: message.content }]
    return message.content.trim()
      ? [{ role: 'assistant', content: message.content }]
      : []
  })
}

/** A turn under way, as the route drives it. */
export interface Turn {
  userMessage: AgentMessage
  assistantMessage: AgentMessage
  /**
   * Resolves with the final assistant message once its end is stored, or
   * told interrupted when it could not be: it never rejects.
   */
  done: Promise<AgentMessage>
  abort: (reason: AbortReason) => void
  /**
   * Hands the pieces of text to `onDelta`, those received before first:
   * the route listens once its stream is open.
   */
  listen: (onDelta: (text: string) => void) => void
  /**
   * Reads the account again, then stops the turn if its session or right
   * is gone, or if the daily limit fell under the turns of the day.
   */
  recheck: (read: () => Promise<Actor | null>) => Promise<void>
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
  retryMs = 100,
}: AgentServiceOptions) {
  /** Turns under way, by conversation. */
  const running = new Map<string, Turn['abort']>()

  /** `can()` grants `ai.chat` to an approved adult only, before T5. */
  const mayConverse = (actor: Actor) => can(actor, 'ai.chat')

  async function owned(actor: Actor, id: string) {
    if (!mayConverse(actor)) return refuse(403, 'FORBIDDEN')
    return (
      (await repository.findConversation(id, actor.id)) ??
      refuse(404, 'NOT_FOUND')
    )
  }

  /** Turns used today against the operator's daily limit. */
  async function usage(actor: Actor) {
    const [used, limit] = await Promise.all([
      repository.usedSince(actor.id, dayStart(now())),
      repository.dailyLimit(),
    ])
    return { used, limit }
  }

  /** The limit fell under the turns used today: a turn under way stops. */
  async function overLimit(actor: Actor) {
    const { used, limit } = await usage(actor)
    return used > limit
  }

  async function startTurn(
    actor: Actor,
    conversationId: string,
    content: string,
    { locale }: { locale: 'fr' | 'en' },
  ): Promise<Refusal | Turn> {
    const conversation = await owned(actor, conversationId)
    if (isRefusal(conversation)) return conversation
    if (!sealer) return refuse(409, 'FEATURE_UNAVAILABLE')
    if (!isAgentModel(conversation.model)) return refuse(400, 'INVALID_REQUEST')
    const model: AgentModel = conversation.model
    if (conversation.turns >= maxAgentTurns)
      return refuse(409, 'CONVERSATION_FULL', { limit: maxAgentTurns })
    if (running.has(conversationId)) return refuse(409, 'TURN_IN_PROGRESS')
    // Held from here, before any other wait: a second turn is refused.
    const controller = new AbortController()
    let reason: AbortReason | null = null
    // Once the loop is over, the outcome is set: a late stop changes nothing.
    let settled = false
    const abort = (why: AbortReason) => {
      if (reason || settled) return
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
      // Stopped or deleted while the turn was prepared: nothing begins,
      // and the limit is not used.
      if (reason)
        return (await repository.findConversation(conversationId, actor.id))
          ? refuse(409, 'TURN_STOPPED')
          : refuse(404, 'NOT_FOUND')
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
      if (begun === 'MISSING') return refuse(404, 'NOT_FOUND')
      if (begun === 'LIMIT') return refuse(429, 'DAILY_LIMIT', { limit })
      started = true
      const initial = serializeMessage(begun.assistantMessage)
      const question = begun.userMessage.content
      // Pieces of text that came before the route listened.
      const early: string[] = []
      let listener: ((text: string) => void) | null = null
      const onDelta = (text: string) => {
        if (listener) listener(text)
        else early.push(text)
      }

      /** Tells the turn interrupted, a few times at most, while it streams. */
      async function lastResort(text: string) {
        for (let attempt = 1; attempt <= lastResortTries; attempt++) {
          try {
            await repository.failStreaming(ids.assistant, text)
            return
          } catch {
            await new Promise((resolve) => setTimeout(resolve, retryMs))
          }
        }
        log.warn({ conversationId }, 'Assistant turn left streaming')
      }

      /** The loop of the turn, then its record. */
      async function run(): Promise<AgentMessage> {
        const deadline = setTimeout(() => abort('timeout'), timeoutMs)
        let text = ''
        let writing: Promise<unknown> = Promise.resolve()
        let pending: NodeJS.Timeout | undefined
        let error: ProviderFailure | null = null
        let finished = false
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
            model: models.model(apiKey, model),
            instructions: instructions[locale],
            messages: [
              ...history(previous),
              { role: 'user', content: question },
            ],
            stopWhen: isStepCount(adultSteps),
            maxOutputTokens,
            maxRetries: 0,
            abortSignal: controller.signal,
            // The error is read below from its status only: never printed.
            onError: () => undefined,
          })
          for await (const part of result.fullStream) {
            if (part.type === 'text-delta' && part.text) {
              text += part.text
              onDelta(part.text)
              pending ??= setTimeout(flush, flushMs)
            } else if (part.type === 'error')
              error ??= models.failureOf(part.error)
            else if (part.type === 'finish') {
              finished = true
              tokens = {
                input: part.totalUsage.inputTokens ?? null,
                output: part.totalUsage.outputTokens ?? null,
              }
            }
          }
        } catch (thrown) {
          error ??= models.failureOf(thrown)
        } finally {
          settled = true
          clearTimeout(deadline)
          clearTimeout(pending)
        }
        // A full answer stays complete, whatever came after its end.
        const stoppedBy: AbortReason | null = reason
        let ending: Ending =
          finished && !error
            ? complete
            : stoppedBy
              ? endings[stoppedBy]
              : error
                ? { status: 'FAILED', failure: error.failure }
                : complete
        if (error && !stoppedBy)
          log.warn(
            { conversationId, cause: error.cause },
            'Assistant provider failed',
          )
        await writing
        let stored: Message | null
        try {
          stored = await repository.finishTurn({
            messageId: ids.assistant,
            usageId: ids.usage,
            conversationId,
            content: text,
            ...ending,
            inputTokens: tokens.input,
            outputTokens: tokens.output,
            now: now(),
          })
        } catch (cause) {
          log.warn(
            { conversationId, cause: (cause as Error).name },
            'Assistant turn not recorded',
          )
          ending = interrupted
          stored = null
          await lastResort(text)
        }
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
        if (!stored)
          // Deleted meanwhile, or not stored: nothing to tell on the bus.
          return {
            ...initial,
            content: text,
            ...ending,
            inputTokens: tokens.input,
            outputTokens: tokens.output,
          }
        notify({ conversationId, messageId: ids.assistant, by: actor.id })
        return serializeMessage(stored)
      }

      const done = run().finally(() => running.delete(conversationId))
      return {
        userMessage: serializeMessage(begun.userMessage),
        assistantMessage: initial,
        done,
        abort,
        listen: (handler) => {
          for (const text of early.splice(0)) handler(text)
          listener = handler
        },
        async recheck(read) {
          try {
            const current = await read()
            if (!current || !mayConverse(current)) abort('access')
            else if (await overLimit(current)) abort('limit')
          } catch (error) {
            log.warn(
              { conversationId, cause: (error as Error).name },
              'Assistant stream check failed',
            )
          }
        },
      }
    } finally {
      if (!started) running.delete(conversationId)
    }
  }

  return {
    mayConverse,
    usage,
    /** The operator's settings of the assistant. */
    async settings() {
      return { dailyMessages: await repository.dailyLimit() }
    },
    async setDailyLimit(dailyMessages: number) {
      return {
        dailyMessages: await repository.setDailyLimit(dailyMessages, now()),
      }
    },
    async listConversations(actor: Actor) {
      return (await repository.listConversations(actor.id)).map(
        ({ id, updatedAt }) => ({ id, updatedAt: updatedAt.toISOString() }),
      )
    },
    async conversation(actor: Actor, id: string) {
      const found = await owned(actor, id)
      if (isRefusal(found)) return found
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
      if (isRefusal(found)) return found
      running.get(id)?.('stopped')
      await repository.deleteConversation(id, actor.id)
      return null
    },
    /** Stops the turn under way at the provider; nothing when none runs. */
    async stop(actor: Actor, id: string) {
      const found = await owned(actor, id)
      if (isRefusal(found)) return found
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
