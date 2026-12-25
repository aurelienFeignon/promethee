import { z } from 'zod'

/**
 * Conversation of an adult with the assistant (ADR 0006, T3): no tools, a
 * stream of text per turn, read again by REST after a cut.
 */

/**
 * Models an adult may choose, by their exact Claude API identifier (models
 * overview of the Claude documentation, read on 25/12/2026). Never a model
 * named by a bare string to `ai`, which would go through its gateway: the
 * API builds an explicit Anthropic instance for each turn.
 */
export const agentModels = [
  'claude-sonnet-5-6',
  'claude-haiku-5-5',
  'claude-opus-5-6',
] as const
export const agentModelSchema = z.enum(agentModels)
export type AgentModel = z.infer<typeof agentModelSchema>
export const isAgentModel = (model: string): model is AgentModel =>
  (agentModels as readonly string[]).includes(model)
/** The adult's default: speed and quality together, at a moderate price. */
export const defaultAgentModel: AgentModel = 'claude-sonnet-5-6'

/** Messages a day and per adult, until the operator changes it. */
export const defaultAgentDailyMessages = 50
export const maxAgentDailyMessages = 1000
/** Longest message an adult may send, in characters. */
export const maxAgentMessageLength = 8000
/** Turns of one conversation: a session, not a memory (ADR 0006). */
export const maxAgentTurns = 50

export const agentMessageRoleSchema = z.enum(['USER', 'ASSISTANT'])
export const agentMessageStatusSchema = z.enum([
  'STREAMING',
  'COMPLETE',
  'STOPPED',
  'FAILED',
])
/**
 * Why a turn ended early, told to the adult in clear words. The error of
 * the provider itself is never sent back.
 */
export const agentFailureSchema = z.enum([
  'DAILY_LIMIT',
  'KEY_REFUSED',
  'PROVIDER_BUSY',
  'PROVIDER_TIMEOUT',
  'PROVIDER_ERROR',
  'ACCESS_LOST',
  'DISCONNECTED',
  'INTERRUPTED',
])
export type AgentMessageStatus = z.infer<typeof agentMessageStatusSchema>
export type AgentFailure = z.infer<typeof agentFailureSchema>

export const agentMessageSchema = z.object({
  id: z.uuid(),
  role: agentMessageRoleSchema,
  content: z.string(),
  status: agentMessageStatusSchema,
  failure: agentFailureSchema.nullable(),
  inputTokens: z.number().int().min(0).nullable(),
  outputTokens: z.number().int().min(0).nullable(),
  createdAt: z.iso.datetime(),
})

export const agentConversationSchema = z.object({
  id: z.uuid(),
  /** Null once the key is deleted: the conversation stays readable. */
  credentialId: z.uuid().nullable(),
  /** As stored: a model later dropped from the list still shows. */
  model: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})
/** A conversation in the list: the panel opens the latest one. */
export const agentConversationSummarySchema = z.object({
  id: z.uuid(),
  updatedAt: z.iso.datetime(),
})
/** The latest conversations of an adult, newest first. */
export const maxAgentConversationsListed = 20
export const agentConversationsSchema = z
  .array(agentConversationSummarySchema)
  .max(maxAgentConversationsListed)
export const agentConversationDetailSchema = agentConversationSchema.extend({
  messages: z.array(agentMessageSchema),
})

export const newAgentConversationSchema = z
  .object({ credentialId: z.uuid(), model: agentModelSchema })
  .strict()
export const agentMessageInputSchema = z
  .object({
    content: z.string().trim().min(1).max(maxAgentMessageLength),
  })
  .strict()

/** Messages used today out of the operator's daily limit. */
export const agentUsageSchema = z.object({
  used: z.number().int().min(0),
  limit: z.number().int().min(0),
})
/** The operator's settings of the assistant. */
export const agentSettingsSchema = z
  .object({
    dailyMessages: z.number().int().min(0).max(maxAgentDailyMessages),
  })
  .strict()

/**
 * Events of the stream of one turn (`text/event-stream`, one JSON object
 * per `data:` line): the messages stored, the text as it comes, then the
 * final assistant message.
 */
export const agentStreamEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('start'),
    userMessage: agentMessageSchema,
    assistantMessage: agentMessageSchema,
  }),
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('end'), message: agentMessageSchema }),
])

export type AgentMessage = z.infer<typeof agentMessageSchema>
export type AgentConversation = z.infer<typeof agentConversationSchema>
export type AgentConversationSummary = z.infer<
  typeof agentConversationSummarySchema
>
export type AgentConversationDetail = z.infer<
  typeof agentConversationDetailSchema
>
export type NewAgentConversation = z.input<typeof newAgentConversationSchema>
export type AgentUsage = z.infer<typeof agentUsageSchema>
export type AgentSettings = z.infer<typeof agentSettingsSchema>
export type AgentStreamEvent = z.infer<typeof agentStreamEventSchema>

/**
 * Domains the assistant's links may lead to (ADR 0006): the official
 * documentation of the workshop tools. A host matches a domain or one of
 * its subdomains. Links within the instance itself are relative paths.
 * Any other link is shown as text.
 */
export const assistantLinkDomains = [
  'freecad.org',
  'openscad.org',
  'kicad.org',
  'arduino.cc',
] as const

/**
 * The address a link of the assistant may open, or null: a path of the
 * instance (`/…`, never `//…`), or an `https:` address on a domain of the
 * list, without credentials.
 */
export function allowedAssistantLink(href: string): string | null {
  const target = href.trim()
  if (/^\/(?![/\\])/.test(target)) {
    // A path of the instance only: no scheme can hide behind it.
    return /^[\x21-\x7e]+$/.test(target) ? target : null
  }
  // Not `URL.parse`, missing before Safari 18.
  let url: URL
  try {
    url = new URL(target)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null
  const host = url.hostname.toLowerCase()
  return assistantLinkDomains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  )
    ? url.href
    : null
}
