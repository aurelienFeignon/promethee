import { z } from 'zod'
import { slugSchema } from './curriculum.js'
import { inventoryUnitSchema } from './inventory.js'
import { parentCodeAttemptSchema } from './accounts.js'
import { materialStatusSchema, maxProjectMaterials } from './materials.js'
import { agentProposalNoticeSchema } from './plans.js'
import { printLessonPaths } from './print-slip.js'
import {
  circuitCheckPath,
  circuitLessonPaths,
  circuitRefusals,
  circuitVerdicts,
} from './circuit.js'

/**
 * Conversation of an adult with the assistant (ADR 0006): a stream of text
 * per turn, read again by REST after a cut (T3), and read-only tools (T4).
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

/**
 * The child's model (ADR 0006, D3A): Haiku 5.5, imposed, Anthropic only.
 * The child never chooses it.
 */
export const childAgentModel: AgentModel = 'claude-haiku-5-5'
/** Messages a day of a child, under the operator's limit if lower. */
export const childAgentDailyMessages = 30
/** Longest message a child may send, in characters. */
export const maxChildMessageLength = 1000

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

/**
 * Tools of the assistant (ADR 0006): the reads (T4), the proposal of a
 * plan (T6), a draft that creates nothing by itself, and the suggestion
 * of a reviewed 3D template (T7), a link to a form the child fills in,
 * the print slip of a library file (T8), a link to a page that starts
 * nothing, and the check of a diagram the child describes (T9), which
 * reads data and runs nothing. Names follow the
 * providers' rule (letters, digits, `_` and `-`). A write, a use of the
 * stock, a progress, a validation or a badge never enters this list
 * (« Ce que l'agent ne fait jamais »).
 */
export const agentToolNames = [
  'lessons_search',
  'lesson_read',
  'inventory_search',
  'projects_list',
  'project_read',
  'project_missing',
  'plan_propose',
  'stl_template_suggest',
  'slip_prepare',
  'circuit_check',
] as const
export type AgentToolName = (typeof agentToolNames)[number]
export const isAgentToolName = (name: string): name is AgentToolName =>
  (agentToolNames as readonly string[]).includes(name)
/**
 * How a call ended: `refused` by `can()`, `error` for a call the API could
 * not run (unknown tool, invalid input, element not found).
 */
export const agentToolStatusSchema = z.enum(['ok', 'refused', 'error'])
/** A name outside the list, made up by the model, is kept as `unknown`. */
export const agentToolCallNameSchema = z.enum([...agentToolNames, 'unknown'])
/** Calls kept per message: 8 steps of a few calls each. */
export const maxAgentToolCalls = 40

/**
 * A call of a tool, as the message keeps it: its name, its end and the
 * size of its result in bytes, never the result itself.
 */
export const agentToolCallSchema = z.object({
  name: agentToolCallNameSchema,
  status: agentToolStatusSchema,
  size: z.number().int().min(0),
})

export const agentMessageSchema = z.object({
  id: z.uuid(),
  role: agentMessageRoleSchema,
  content: z.string(),
  status: agentMessageStatusSchema,
  failure: agentFailureSchema.nullable(),
  /** The tools called during the turn, in order. */
  toolCalls: z.array(agentToolCallSchema).max(maxAgentToolCalls).default([]),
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
  /**
   * A child's conversation is a session (ADR 0006, T5): it takes messages
   * only in the sign-in that opened it, and, in WITH_ADULT mode, once the
   * parent code was typed for it. Absent for an adult.
   */
  current: z.boolean().optional(),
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

/** An adult chooses its key and its model. */
export const newAdultConversationSchema = z
  .object({ credentialId: z.uuid(), model: agentModelSchema })
  .strict()
/**
 * A child opens a session: its key and its model come from the grant; in
 * WITH_ADULT mode, the adult types the parent code. A code of the wrong
 * shape still counts as a wrong one.
 */
export const newChildConversationSchema = z
  .object({
    parentCode: parentCodeAttemptSchema.optional(),
  })
  .strict()
export const newAgentConversationSchema = z.union([
  newAdultConversationSchema,
  newChildConversationSchema,
])
/**
 * What the panel was opened on: a published lesson or a project. The API
 * checks it with `can()` and gives the model its identifiers only.
 */
export const agentContextSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('lesson'),
      courseSlug: slugSchema,
      moduleSlug: slugSchema,
      lessonSlug: slugSchema,
    })
    .strict(),
  z.object({ kind: z.literal('project'), projectId: z.uuid() }).strict(),
])

export const agentMessageInputSchema = z
  .object({
    content: z.string().trim().min(1).max(maxAgentMessageLength),
    context: agentContextSchema.optional(),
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
 * A line of « what is missing », as `project_missing` computes it: the
 * status comes from the API (`materialStatus`), never from the model.
 */
export const agentMissingLineSchema = z.object({
  name: z.string(),
  unit: inventoryUnitSchema,
  required: z.number().int().positive(),
  available: z.number().int().min(0),
  shortage: z.number().int().min(0),
  status: materialStatusSchema,
})
export const agentMissingSchema = z.object({
  projectId: z.uuid(),
  lines: z.array(agentMissingLineSchema).max(maxProjectMaterials),
})

/**
 * The template `stl_template_suggest` suggests (T7): the path of its form
 * on the site, with the values to prefill. Nothing is rendered nor checked
 * before the child sets them and asks for the render.
 */
export const agentTemplateNoticeSchema = z.object({
  slug: slugSchema,
  path: z
    .string()
    .max(500)
    .regex(/^\/library\/templates\/[a-z0-9-]+(\?[a-z0-9_=.&-]*)?$/),
})
export type AgentTemplateNotice = z.infer<typeof agentTemplateNoticeSchema>

/**
 * The page `slip_prepare` links to (T8): the print slip of a file of
 * the library, or the first lesson a child must do first. It starts
 * nothing: Prométhée sends nothing to the printer.
 */
export const agentPrintNoticeSchema = z.object({
  lessonRequired: z.boolean(),
  path: z.union([
    z.string().regex(/^\/library\/[0-9a-f-]{36}\/print$/),
    z.enum(printLessonPaths),
  ]),
})
export type AgentPrintNotice = z.infer<typeof agentPrintNoticeSchema>

/**
 * What `circuit_check` found (T9), for the panel: the verdict and its
 * counts, the refusals, and the page « Vérifier mon schéma » or the
 * lesson a child must do first. The panel always says the tool checked
 * the diagram, not the build.
 */
export const agentCircuitNoticeSchema = z.object({
  /** Null when the check did not run: the lesson first. */
  verdict: z.enum(circuitVerdicts).nullable(),
  refusals: z.array(z.enum(circuitRefusals)).max(circuitRefusals.length),
  problems: z.number().int().min(0),
  warnings: z.number().int().min(0),
  lessonRequired: z.boolean(),
  path: z.union([z.literal(circuitCheckPath), z.enum(circuitLessonPaths)]),
})
export type AgentCircuitNotice = z.infer<typeof agentCircuitNoticeSchema>

/**
 * A tool call as the stream tells it: `running` once the model asked for
 * it, then its end. `missing` carries the structured result of
 * `project_missing`, which the panel shows as chips; the stored message
 * keeps only the name, the end and the size of each call.
 */
export const agentToolEventSchema = z.object({
  type: z.literal('tool'),
  id: z.string().min(1).max(200),
  name: agentToolCallNameSchema,
  status: z.union([z.literal('running'), agentToolStatusSchema]),
  missing: agentMissingSchema.optional(),
  /** What `plan_propose` stored, for a link to the card « À valider ». */
  proposal: agentProposalNoticeSchema.optional(),
  /** The form `stl_template_suggest` links to, prefilled, not checked. */
  template: agentTemplateNoticeSchema.optional(),
  /** The print slip `slip_prepare` links to, or its lesson (T8). */
  print: agentPrintNoticeSchema.optional(),
  /** What `circuit_check` found in the diagram, never a verdict on the build (T9). */
  circuit: agentCircuitNoticeSchema.optional(),
})

/**
 * Events of the stream of one turn (`text/event-stream`, one JSON object
 * per `data:` line): the messages stored, the text as it comes and the
 * tools called, then the final assistant message.
 */
export const agentStreamEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('start'),
    userMessage: agentMessageSchema,
    assistantMessage: agentMessageSchema,
  }),
  z.object({ type: z.literal('delta'), text: z.string() }),
  agentToolEventSchema,
  z.object({ type: z.literal('end'), message: agentMessageSchema }),
])

export type AgentMessage = z.infer<typeof agentMessageSchema>
export type AgentToolCall = z.infer<typeof agentToolCallSchema>
export type AgentToolStatus = z.infer<typeof agentToolStatusSchema>
export type AgentContext = z.infer<typeof agentContextSchema>
export type AgentMissing = z.infer<typeof agentMissingSchema>
export type AgentMissingLine = z.infer<typeof agentMissingLineSchema>
export type AgentToolEvent = z.infer<typeof agentToolEventSchema>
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
