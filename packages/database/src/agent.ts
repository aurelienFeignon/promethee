import {
  defaultAgentDailyMessages,
  maxAgentConversationsListed,
} from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'

const day = 24 * 60 * 60 * 1000
/** A conversation is purged 30 days after its creation (ADR 0006). */
export const conversationRetentionMs = 30 * day
/** The usage journal, without text, keeps a year. */
export const usageRetentionMs = 365 * day

const messageFields = {
  id: true,
  role: true,
  content: true,
  status: true,
  failure: true,
  inputTokens: true,
  outputTokens: true,
  toolCalls: true,
  createdAt: true,
} as const

const conversationFields = {
  id: true,
  credentialId: true,
  model: true,
  createdAt: true,
  updatedAt: true,
  sessionHash: true,
  adultConfirmedById: true,
} as const

type Status = 'STREAMING' | 'COMPLETE' | 'STOPPED' | 'FAILED'

/** The usage rows of `ownerId` since `since`: the turns of its day. */
const usageSince = (ownerId: string, since: Date) => ({
  ownerId,
  createdAt: { gte: since },
})

/**
 * Conversations of the adults with the assistant (ADR 0006, T3). Every
 * read and deletion names the owner: an adult reaches only its own.
 */
export function createAgentRepository(client: PrismaClient) {
  return {
    /** The latest conversations of `ownerId`, newest first. */
    listConversations: (ownerId: string) =>
      client.agentConversation.findMany({
        where: { ownerId },
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        take: maxAgentConversationsListed,
        select: { id: true, updatedAt: true },
      }),
    async findConversation(id: string, ownerId: string) {
      const found = await client.agentConversation.findFirst({
        where: { id, ownerId },
        select: {
          ...conversationFields,
          _count: { select: { messages: { where: { role: 'USER' } } } },
        },
      })
      if (!found) return null
      const { _count, ...conversation } = found
      return { ...conversation, turns: _count.messages }
    },
    /** The messages of a conversation, oldest first. */
    messages: (conversationId: string) =>
      client.agentMessage.findMany({
        where: { conversationId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: messageFields,
      }),
    async createConversation(data: {
      id: string
      ownerId: string
      credentialId: string
      model: string
      now: Date
      /** A child's session (T5): the sign-in that alone may write to it. */
      sessionHash?: string | null
      adultConfirmedById?: string | null
    }) {
      const { now, ...fields } = data
      return client.agentConversation.create({
        data: { ...fields, createdAt: now, updatedAt: now },
        select: conversationFields,
      })
    },
    async deleteConversation(id: string, ownerId: string) {
      const result = await client.agentConversation.deleteMany({
        where: { id, ownerId },
      })
      return result.count > 0
    },
    /** Turns of `ownerId` since `since`, for the daily limit. */
    usedSince: (ownerId: string, since: Date) =>
      client.agentUsage.count({ where: usageSince(ownerId, since) }),
    /**
     * Starts a turn while the owner used fewer than `limit` turns since
     * `since`, counted in the same transaction: its usage row, the adult's
     * message and the assistant's, empty and STREAMING. `LIMIT` once the
     * limit is reached, `MISSING` when the conversation was deleted
     * meanwhile: nothing is written then, the limit is not used.
     */
    beginTurn: (turn: {
      conversationId: string
      ownerId: string
      model: string
      content: string
      limit: number
      since: Date
      now: Date
      ids: { usage: string; user: string; assistant: string }
      /**
       * A child's turn: the session it was checked in, still the
       * conversation's, or nothing begins (an escalation closed it).
       */
      sessionHash?: string
    }) =>
      client.$transaction(async (transaction) => {
        const { conversationId, now, ids } = turn
        // The client runs one operation at a time: no deletion nor
        // closing can come between this read and the writes below.
        const found = await transaction.agentConversation.findFirst({
          where: { id: conversationId, ownerId: turn.ownerId },
          select: { sessionHash: true },
        })
        if (!found) return 'MISSING' as const
        if (
          turn.sessionHash !== undefined &&
          found.sessionHash !== turn.sessionHash
        )
          return 'SESSION_CLOSED' as const
        const used = await transaction.agentUsage.count({
          where: usageSince(turn.ownerId, turn.since),
        })
        if (used >= turn.limit) return 'LIMIT' as const
        await transaction.agentUsage.create({
          data: {
            id: ids.usage,
            ownerId: turn.ownerId,
            conversationId,
            model: turn.model,
            createdAt: now,
          },
        })
        const userMessage = await transaction.agentMessage.create({
          data: {
            id: ids.user,
            conversationId,
            role: 'USER',
            content: turn.content,
            status: 'COMPLETE',
            createdAt: now,
          },
          select: messageFields,
        })
        // A millisecond later: the answer always sorts after its question.
        const assistantMessage = await transaction.agentMessage.create({
          data: {
            id: ids.assistant,
            conversationId,
            role: 'ASSISTANT',
            content: '',
            status: 'STREAMING',
            createdAt: new Date(now.getTime() + 1),
          },
          select: messageFields,
        })
        await transaction.agentConversation.update({
          where: { id: conversationId },
          data: { updatedAt: now },
        })
        return { userMessage, assistantMessage }
      }),
    /**
     * A turn answered without the provider (T5): the child's message and a
     * fixed answer, both complete. No usage row: an answer that sends the
     * child to an adult never waits for the daily limit. `MISSING` when
     * the conversation was deleted meanwhile.
     */
    recordFixedTurn: (turn: {
      conversationId: string
      ownerId: string
      content: string
      answer: string
      now: Date
      ids: { user: string; assistant: string }
    }) =>
      client.$transaction(async (transaction) => {
        const { conversationId, now, ids } = turn
        const found = await transaction.agentConversation.count({
          where: { id: conversationId, ownerId: turn.ownerId },
        })
        if (!found) return 'MISSING' as const
        const userMessage = await transaction.agentMessage.create({
          data: {
            id: ids.user,
            conversationId,
            role: 'USER',
            content: turn.content,
            status: 'COMPLETE',
            createdAt: now,
          },
          select: messageFields,
        })
        const assistantMessage = await transaction.agentMessage.create({
          data: {
            id: ids.assistant,
            conversationId,
            role: 'ASSISTANT',
            content: turn.answer,
            status: 'COMPLETE',
            createdAt: new Date(now.getTime() + 1),
          },
          select: messageFields,
        })
        await transaction.agentConversation.update({
          where: { id: conversationId },
          data: { updatedAt: now },
        })
        return { userMessage, assistantMessage }
      }),
    /**
     * Ends a child's session after an escalation (ADR 0006, T5): the
     * conversation stays readable, and takes no more messages.
     */
    closeSession: (conversationId: string) =>
      client.agentConversation.updateMany({
        where: { id: conversationId },
        data: { sessionHash: null },
      }),
    /** The text received so far, while the message streams. */
    saveProgress: (id: string, content: string) =>
      client.agentMessage.updateMany({
        where: { id, status: 'STREAMING' },
        data: { content },
      }),
    /**
     * Ends a turn: the message's text, status and tokens, the tokens of its
     * usage row. Null when the conversation was deleted meanwhile.
     */
    finishTurn: (end: {
      messageId: string
      usageId: string
      conversationId: string
      content: string
      status: Exclude<Status, 'STREAMING'>
      failure: string | null
      inputTokens: number | null
      outputTokens: number | null
      /** Name, status and size of each call, never its result. */
      toolCalls: readonly { name: string; status: string; size: number }[]
      now: Date
    }) =>
      client.$transaction(async (transaction) => {
        const tokens = {
          inputTokens: end.inputTokens ?? 0,
          outputTokens: end.outputTokens ?? 0,
        }
        await transaction.agentUsage.updateMany({
          where: { id: end.usageId },
          data: { ...tokens, toolCalls: end.toolCalls.length },
        })
        const updated = await transaction.agentMessage.updateMany({
          where: { id: end.messageId },
          data: {
            content: end.content,
            status: end.status,
            failure: end.failure,
            inputTokens: end.inputTokens,
            outputTokens: end.outputTokens,
            toolCalls: JSON.stringify(
              end.toolCalls.map(({ name, status, size }) => ({
                name,
                status,
                size,
              })),
            ),
          },
        })
        if (updated.count === 0) return null
        await transaction.agentConversation.updateMany({
          where: { id: end.conversationId },
          data: { updatedAt: end.now },
        })
        return transaction.agentMessage.findUnique({
          where: { id: end.messageId },
          select: messageFields,
        })
      }),
    /**
     * Tells a message interrupted when its end could not be stored, if it
     * still streams: the last resort after a failed `finishTurn`.
     */
    failStreaming: (id: string, content: string) =>
      client.agentMessage.updateMany({
        where: { id, status: 'STREAMING' },
        data: { content, status: 'FAILED', failure: 'INTERRUPTED' },
      }),
    /**
     * Messages left STREAMING by a stop of the API: no turn survives it,
     * so they are told interrupted at the start.
     */
    async failInterrupted() {
      const result = await client.agentMessage.updateMany({
        where: { status: 'STREAMING' },
        data: { status: 'FAILED', failure: 'INTERRUPTED' },
      })
      return result.count
    },
    /** Turns a day per adult, set by the operator. */
    async dailyLimit() {
      const settings = await client.instanceSettings.findUnique({
        where: { id: 1 },
        select: { agentDailyMessages: true },
      })
      return settings?.agentDailyMessages ?? defaultAgentDailyMessages
    },
    async setDailyLimit(agentDailyMessages: number, now: Date) {
      await client.instanceSettings.upsert({
        where: { id: 1 },
        create: { id: 1, agentDailyMessages, updatedAt: now },
        update: { agentDailyMessages, updatedAt: now },
      })
      return agentDailyMessages
    },
    /**
     * Daily purge: the conversations created 30 days ago or more, with
     * their messages, and the usage journal older than a year.
     */
    purge: (now: Date) =>
      client.$transaction(async (transaction) => {
        const conversations = await transaction.agentConversation.deleteMany({
          where: {
            createdAt: {
              lte: new Date(now.getTime() - conversationRetentionMs),
            },
          },
        })
        const usage = await transaction.agentUsage.deleteMany({
          where: {
            createdAt: { lte: new Date(now.getTime() - usageRetentionMs) },
          },
        })
        return { conversations: conversations.count, usage: usage.count }
      }),
  }
}

export type AgentRepository = ReturnType<typeof createAgentRepository>
