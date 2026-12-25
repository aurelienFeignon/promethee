import { MockLanguageModelV4 } from 'ai/test'
import type { AgentModel } from '@promethee/contracts'
import { anthropicFailure } from '../modules/agent/models'
import type { AgentModels } from '../modules/agent/models'

/** A part the simulated provider streams, as `@ai-sdk/provider` types it. */
type Part = Parameters<
  ReadableStreamDefaultController<
    Awaited<
      ReturnType<MockLanguageModelV4['doStream']>
    >['stream'] extends ReadableStream<infer P>
      ? P
      : never
  >['enqueue']
>[0]

export const usage = (input: number, output: number) => ({
  inputTokens: { total: input, noCache: input, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: output, text: output, reasoning: 0 },
})

export const textParts = (...pieces: string[]): Part[] => [
  { type: 'stream-start', warnings: [] },
  { type: 'text-start', id: 't' },
  ...pieces.map((delta) => ({ type: 'text-delta' as const, id: 't', delta })),
]

export const finishParts = (input = 11, output = 7): Part[] => [
  { type: 'text-end', id: 't' },
  {
    type: 'finish',
    finishReason: { unified: 'stop', raw: 'end_turn' },
    usage: usage(input, output),
  },
]

/** One call of the simulated provider, driven by the test. */
export interface Call {
  apiKey: string
  model: AgentModel
  options: Parameters<MockLanguageModelV4['doStream']>[0]
  push: (...parts: Part[]) => void
  close: () => void
  /** Resolves once the turn's signal aborted the call. */
  aborted: Promise<unknown>
}

/**
 * A model factory whose every call streams what the test pushes: no
 * network, no key leaves the process. `script` answers a call at once;
 * without it the call waits for the test. `fail` rejects the call as the
 * provider would before streaming.
 */
export function simulatedModels() {
  const calls: Call[] = []
  const waiting: ((call: Call) => void)[] = []
  const unclaimed: Call[] = []
  let script: ((call: Call) => void) | null = null
  let fail: unknown = null
  const build: AgentModels['model'] = (apiKey, model) =>
    new MockLanguageModelV4({
      doStream: async (options) => {
        if (fail) {
          const error = fail
          fail = null
          throw error
        }
        let controller!: ReadableStreamDefaultController<Part>
        const stream = new ReadableStream<Part>({
          start: (own) => void (controller = own),
        })
        let closed = false
        const aborted = new Promise((resolve) => {
          const signal = options.abortSignal
          if (signal?.aborted) resolve(signal.reason)
          signal?.addEventListener('abort', () => {
            resolve(signal.reason)
            if (!closed) controller.error(signal.reason)
            closed = true
          })
        })
        const call: Call = {
          apiKey,
          model,
          options,
          push: (...parts) => {
            for (const part of parts) if (!closed) controller.enqueue(part)
          },
          close: () => {
            if (!closed) controller.close()
            closed = true
          },
          aborted,
        }
        calls.push(call)
        if (script) script(call)
        else {
          const resolve = waiting.shift()
          if (resolve) resolve(call)
          else unclaimed.push(call)
        }
        return { stream }
      },
    })
  const factory: AgentModels = { model: build, failureOf: anthropicFailure }
  return {
    factory,
    calls,
    /** Answers every next call at once with `parts`, then closes it. */
    answer(parts: Part[] | null) {
      script = parts
        ? (call) => {
            call.push(...parts)
            call.close()
          }
        : null
    },
    /** The next call, once the service makes it. */
    nextCall: () =>
      new Promise<Call>((resolve) => {
        const call = unclaimed.shift()
        if (call) resolve(call)
        else waiting.push(resolve)
      }),
    failNext(error: unknown) {
      fail = error
    },
    /** Drops the calls no test claimed. */
    forget() {
      unclaimed.length = 0
    },
  }
}

/** A step of the model that calls tools, each `[name, input, id?]`. */
export const toolCallParts = (
  ...calls: [name: string, input: unknown, id?: string][]
): Part[] => [
  { type: 'stream-start', warnings: [] },
  ...calls.map(([toolName, input, id], index) => ({
    type: 'tool-call' as const,
    toolCallId: id ?? `call-${index + 1}`,
    toolName,
    input: JSON.stringify(input),
  })),
  {
    type: 'finish',
    finishReason: { unified: 'tool-calls', raw: 'tool_use' },
    usage: usage(5, 2),
  },
]

/** A whole step of text, opened and ended. */
export const answerParts = (...pieces: string[]): Part[] => [
  ...textParts(...pieces),
  ...finishParts(),
]
