import { defaultAgentDailyMessages } from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'

const day = 24 * 60 * 60 * 1000
/** A conversation is purged 30 days after its creation (ADR 0006). */
export const conversationRetentionMs = 30 * day
/** The usage journal, without text, keeps a year. */
export const usageRetentionMs = 365 * day
/** Characters of the first message shown as the title of a conversation. */
const titleLength = 80

const messageFields = {
  id: true,
  role: true,
  content: true,
  status: true,
  failure: true,
  inputTokens: true,
  outputTokens: true,
  createdAt: true,
} as const

const conversationFields = {
  id: true,
  credentialId: true,
  model: true,
  createdAt: true,
  updatedAt: true,
  // The first message of the adult names the conversation.
  messages: {
    where: { role: 'USER' },
    orderBy: { createdAt: 'asc' },
    take: 1,
    select: { content: true },
  },
} as const

type Status = 'STREAMING' | 'COMPLETE' | 'STOPPED' | 'FAILED'

function withTitle<T extends { messages: { content: string }[] }>({
  messages,
  ...conversation
}: T) {
  return {
    ...conversation,
    title: messages[0]?.content.slice(0, titleLength) ?? null,
  }
}

/**
 * Conversations of the adults with the assistant (ADR 0006, T3). Every
 * read and deletion names the owner: an adult reaches only its own.
 */
export function createAgentRepository(client: PrismaClient) {
  return {
    async listConversations(ownerId: string) {
      const found = await client.agentConversation.findMany({
        where: { ownerId },
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        select: conversationFields,
      })
      return found.map(withTitle)
    },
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
      return { ...withTitle(conversation), turns: _count.messages }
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
    }) {
      const { now, ...fields } = data
      const created = await client.agentConversation.create({
        data: { ...fields, createdAt: now, updatedAt: now },
        select: conversationFields,
      })
      return withTitle(created)
    },
    async deleteConversation(id: string, ownerId: string) {
      const result = await client.agentConversation.deleteMany({
        where: { id, ownerId },
      })
      return result.count > 0
    },
    /** Turns of `ownerId` since `since`, for the daily limit. */
    usedSince: (ownerId: string, since: Date) =>
      client.agentUsage.count({
        where: { ownerId, createdAt: { gte: since } },
      }),
    /**
     * Starts a turn while the owner used fewer than `limit` turns since
     * `since`, counted in the same transaction: its usage row, the adult's
     * message and the assistant's, empty and STREAMING. Null once the
     * limit is reached.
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
    }) =>
      client.$transaction(async (transaction) => {
        const used = await transaction.agentUsage.count({
          where: { ownerId: turn.ownerId, createdAt: { gte: turn.since } },
        })
        if (used >= turn.limit) return null
        const { conversationId, now, ids } = turn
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
      now: Date
    }) =>
      client.$transaction(async (transaction) => {
        const tokens = {
          inputTokens: end.inputTokens ?? 0,
          outputTokens: end.outputTokens ?? 0,
        }
        await transaction.agentUsage.updateMany({
          where: { id: end.usageId },
          data: tokens,
        })
        const updated = await transaction.agentMessage.updateMany({
          where: { id: end.messageId },
          data: {
            content: end.content,
            status: end.status,
            failure: end.failure,
            inputTokens: end.inputTokens,
            outputTokens: end.outputTokens,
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
