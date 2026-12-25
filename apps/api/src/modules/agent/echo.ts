import { simulateReadableStream } from 'ai'
import type { AgentModel } from '@promethee/contracts'
import { anthropicFailure } from './models.js'
import type { AgentModels, ChatModel } from './models.js'
import { folded } from './tools.js'

/**
 * Stand-in model of the end-to-end tests (ADR 0006), out of the
 * production models: `server.ts` takes it under NODE_ENV=test only.
 */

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

/** The answer of the stand-in model once `project_missing` answered. */
export const echoMissingAnswer = [
  'Voici ce que l’atelier ',
  'a calculé pour ce projet : ',
  'les statuts viennent de l’API.',
]

type EchoPrompt = Parameters<ChatModel['doStream']>[0]['prompt']
type EchoPart =
  | { type: 'text'; pieces: string[] }
  | { type: 'tool'; name: string; input: Record<string, unknown> }

/**
 * What the stand-in model does next, read from its prompt. Asked what a
 * project lacks (« manque », « missing »), it lists the projects, then
 * calls `project_missing` on the one whose title the question names, then
 * answers in a fixed text. Otherwise it streams `echoAnswer`. It obeys no
 * text of a tool result: it only reads the identifiers and titles of
 * `projects_list`.
 */
export function echoStep(
  prompt: EchoPrompt,
  tools: readonly string[],
): EchoPart {
  const question = [...prompt]
    .reverse()
    .find((message) => message.role === 'user')
  const asked =
    question?.role === 'user'
      ? question.content
          .flatMap((part) => (part.type === 'text' ? [part.text] : []))
          .join(' ')
      : ''
  const last = prompt.at(-1)
  if (last?.role === 'user' && /manque|missing/i.test(asked))
    return tools.includes('projects_list')
      ? { type: 'tool', name: 'projects_list', input: {} }
      : { type: 'text', pieces: echoAnswer }
  if (last?.role !== 'tool') return { type: 'text', pieces: echoAnswer }
  const result = last.content.find((part) => part.type === 'tool-result')
  if (result?.toolName === 'projects_list' && result.output.type === 'json') {
    const { projects = [] } = result.output.value as {
      projects?: { id: string; title: { text: string } }[]
    }
    const named = projects.find(({ title }) =>
      folded(asked).includes(folded(title.text)),
    )
    if (named && tools.includes('project_missing'))
      return {
        type: 'tool',
        name: 'project_missing',
        input: { projectId: named.id },
      }
  }
  if (result?.toolName === 'project_missing')
    return { type: 'text', pieces: echoMissingAnswer }
  return { type: 'text', pieces: echoAnswer }
}

const echoUsage = (output: number) => ({
  inputTokens: { total: 12, noCache: 12, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: output, text: undefined, reasoning: undefined },
})

/**
 * Stand-in model of the end-to-end tests, chosen by
 * `PROMETHEE_TEST_AGENT_MODEL=echo` under NODE_ENV=test only: no call
 * leaves the machine. It streams `echoAnswer`, a piece every `delayMs`,
 * and stops when the turn is aborted; asked what a project lacks, it calls
 * the read tools first (`echoStep`).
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
    doStream: async ({ prompt, tools = [] }) => {
      const step = echoStep(
        prompt,
        tools.map(({ name }) => name),
      )
      const body =
        step.type === 'tool'
          ? [
              {
                type: 'tool-call' as const,
                toolCallId: `echo-${prompt.length}`,
                toolName: step.name,
                input: JSON.stringify(step.input),
              },
              {
                type: 'finish' as const,
                finishReason: {
                  unified: 'tool-calls' as const,
                  raw: 'tool_use',
                },
                usage: echoUsage(1),
              },
            ]
          : [
              { type: 'text-start' as const, id: 'echo' },
              ...step.pieces.map((delta) => ({
                type: 'text-delta' as const,
                id: 'echo',
                delta,
              })),
              { type: 'text-end' as const, id: 'echo' },
              {
                type: 'finish' as const,
                finishReason: { unified: 'stop' as const, raw: 'end_turn' },
                usage: echoUsage(step.pieces.length),
              },
            ]
      return {
        stream: simulateReadableStream({
          chunkDelayInMs: delayMs,
          initialDelayInMs: delayMs,
          chunks: [{ type: 'stream-start' as const, warnings: [] }, ...body],
        }),
      }
    },
  }
}
