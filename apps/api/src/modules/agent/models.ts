import { createAnthropic } from '@ai-sdk/anthropic'
import { APICallError, simulateReadableStream } from 'ai'
import type { LanguageModel } from 'ai'
import type { AgentFailure, AgentModel } from '@promethee/contracts'

/** A model object, never a bare identifier that `ai` would send to its gateway. */
export type ChatModel = Exclude<LanguageModel, string>

/** The clear reason of a provider error, and its cause for the log. */
export interface ProviderFailure {
  failure: AgentFailure
  cause: string
}

/**
 * The models of the assistant: `model` builds the model of one turn from
 * the adult's key, opened for that turn; `failureOf` reads its errors. The
 * API is the only caller; tests inject simulated models instead.
 */
export interface AgentModels {
  model: (apiKey: string, model: AgentModel) => ChatModel
  failureOf: (error: unknown) => ProviderFailure
}

/** The HTTP status of an error, which never quotes its text. */
function statusOf(error: unknown) {
  // A request refused is an APICallError; an error in the middle of the
  // stream is a plain object with the same status.
  if (APICallError.isInstance(error)) return error.statusCode
  return error &&
    typeof error === 'object' &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
    ? error.statusCode
    : undefined
}

/**
 * The clear reason of an Anthropic error, read from its HTTP status only:
 * the error itself, which may quote the request, is never kept. With
 * `maxRetries: 0`, no RetryError wraps it.
 */
export function anthropicFailure(error: unknown): ProviderFailure {
  const status = statusOf(error)
  const cause = status
    ? `HTTP ${status}`
    : error instanceof Error
      ? error.name
      : 'unknown'
  if (status === 401 || status === 403) return { failure: 'KEY_REFUSED', cause }
  if (status === 429 || status === 503 || status === 529)
    return { failure: 'PROVIDER_BUSY', cause }
  return { failure: 'PROVIDER_ERROR', cause }
}

/** Anthropic's API, named explicitly: `ANTHROPIC_BASE_URL` is never read. */
export const anthropicBaseUrl = 'https://api.anthropic.com/v1'

/**
 * An explicit Anthropic instance per turn (ADR 0006): the key lives in
 * this closure for the turn only, and no request goes to the gateway.
 */
export const anthropicModels: AgentModels = {
  model: (apiKey, model) =>
    createAnthropic({ apiKey, baseURL: anthropicBaseUrl })(model),
  failureOf: anthropicFailure,
}

/** The fixed answer of the stand-in model, in pieces. */
export const echoAnswer = [
  'Réponse **simulée** ',
  'de l’assistant, ',
  'pour les tests ',
  'de bout en bout. ',
  'Aucun fournisseur ',
  'n’est appelé : ',
  'ce texte arrive ',
  'en plusieurs morceaux, ',
  'pour que l’on voie ',
  'le flux et que ',
  'l’on puisse ',
  'l’arrêter.',
]

/**
 * Stand-in model of the end-to-end tests, chosen by
 * `PROMETHEE_TEST_AGENT_MODEL=echo` under NODE_ENV=test only: no call
 * leaves the machine. It streams `echoAnswer`, a piece every `delayMs`,
 * and stops when the turn is aborted.
 */
export function echoModels(delayMs = 250): AgentModels {
  return {
    model: (_apiKey, model) => echoModel(model, delayMs),
    failureOf: anthropicFailure,
  }
}

function echoModel(model: AgentModel, delayMs: number): ChatModel {
  return {
    specificationVersion: 'v4',
    provider: 'promethee-echo',
    modelId: model,
    supportedUrls: {},
    doGenerate: () => Promise.reject(new Error('The echo model only streams')),
    doStream: async () => ({
      stream: simulateReadableStream({
        chunkDelayInMs: delayMs,
        initialDelayInMs: delayMs,
        chunks: [
          { type: 'stream-start' as const, warnings: [] },
          { type: 'text-start' as const, id: 'echo' },
          ...echoAnswer.map((delta) => ({
            type: 'text-delta' as const,
            id: 'echo',
            delta,
          })),
          { type: 'text-end' as const, id: 'echo' },
          {
            type: 'finish' as const,
            finishReason: { unified: 'stop' as const, raw: 'end_turn' },
            usage: {
              inputTokens: {
                total: 12,
                noCache: 12,
                cacheRead: 0,
                cacheWrite: 0,
              },
              outputTokens: {
                total: echoAnswer.length,
                text: undefined,
                reasoning: undefined,
              },
            },
          },
        ],
      }),
    }),
  }
}
