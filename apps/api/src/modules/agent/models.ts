import { createAnthropic } from '@ai-sdk/anthropic'
import { simulateReadableStream } from 'ai'
import type { LanguageModel } from 'ai'
import type { AgentModel } from '@promethee/contracts'

/** A model object, never a bare identifier that `ai` would send to its gateway. */
export type ChatModel = Exclude<LanguageModel, string>

/**
 * Builds the model of one turn from the adult's key, opened for that turn.
 * The API is the only caller; tests inject a simulated model instead.
 */
export type ModelFactory = (apiKey: string, model: AgentModel) => ChatModel

/** Anthropic's API, named explicitly: `ANTHROPIC_BASE_URL` is never read. */
export const anthropicBaseUrl = 'https://api.anthropic.com/v1'

/**
 * An explicit Anthropic instance per turn (ADR 0006): the key lives in
 * this closure for the turn only, and no request goes to the gateway.
 */
export const anthropicModels: ModelFactory = (apiKey, model) =>
  createAnthropic({ apiKey, baseURL: anthropicBaseUrl })(model)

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
export function echoModels(delayMs = 250): ModelFactory {
  return (_apiKey, model) => ({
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
  })
}
