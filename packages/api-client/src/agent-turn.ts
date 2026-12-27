import type {
  AgentCircuitNotice,
  AgentMessage,
  AgentMissing,
  AgentPrintNotice,
  AgentProposalNotice,
  AgentTemplateNotice,
  AgentToolEvent,
} from '@promethee/contracts'

/**
 * The pure logic of an assistant turn, shared by the site's panel and the
 * Android screen (ADR 0006, T3 and T4). No React: each client keeps its
 * own state and rendering.
 */

/**
 * The messages with `changed` put in place, or added at the end: a read
 * of REST may already hold them.
 */
export function upsertMessages(
  messages: AgentMessage[],
  ...changed: AgentMessage[]
) {
  const next = messages.map(
    (message) => changed.find(({ id }) => id === message.id) ?? message,
  )
  for (const message of changed)
    if (!messages.some(({ id }) => id === message.id)) next.push(message)
  return next
}

/** Longest wait for a turn that streams elsewhere: past it, reads stop. */
export const streamingPollMs = 90_000

/**
 * Delay of the next read of a conversation whose turn streams elsewhere
 * (another tab or device, or a stream this client lost), or false: none
 * streams, or it began too long ago to still run.
 */
export function streamingPoll(messages: AgentMessage[], now: number) {
  const streaming = messages.find(({ status }) => status === 'STREAMING')
  return streaming && now - Date.parse(streaming.createdAt) < streamingPollMs
    ? 2000
    : false
}

/** The answer ended before its end: stopped or failed. */
export const isEnded = ({ status }: Pick<AgentMessage, 'status'>) =>
  status === 'STOPPED' || status === 'FAILED'

/** A call as a client shows it: under way, or ended. */
export type ShownCall = Pick<AgentToolEvent, 'name' | 'status'>

/**
 * The words of a call, as translation keys of the `assistant` namespace:
 * « Consulte l’inventaire… » while it runs, « A consulté l’inventaire »
 * once done, or the refusal or failure with its target, itself a key.
 * Never the result of the tool.
 */
export function toolCallMessage({ name, status }: ShownCall): {
  key: string
  target?: string
} {
  return status === 'running' || status === 'ok'
    ? { key: `tool_${name}_${status}` }
    : {
        key: status === 'refused' ? 'toolRefused' : 'toolFailed',
        target: `toolTarget_${name}`,
      }
}

/**
 * What the stream told of the tools of an answer: its calls as they go,
 * by identifier, and the results of `project_missing`, `plan_propose`,
 * `stl_template_suggest`, `slip_prepare` and `circuit_check`, which REST
 * never gives back.
 */
export interface LiveTools {
  calls: (ShownCall & { id: string })[]
  missing: AgentMissing[]
  proposals: AgentProposalNotice[]
  templates: AgentTemplateNotice[]
  prints: AgentPrintNotice[]
  circuits: AgentCircuitNotice[]
}

const noTools: LiveTools = {
  calls: [],
  missing: [],
  proposals: [],
  templates: [],
  prints: [],
  circuits: [],
}

const add = <T>(list: T[], value: T | undefined) =>
  value ? [...list, value] : list

/** The tools of a turn after one more event of its stream. */
export function withToolEvent(
  live: LiveTools | undefined,
  event: AgentToolEvent,
): LiveTools {
  const known = live ?? noTools
  const call = { id: event.id, name: event.name, status: event.status }
  return {
    calls: known.calls.some(({ id }) => id === event.id)
      ? known.calls.map((shown) => (shown.id === event.id ? call : shown))
      : [...known.calls, call],
    missing: add(known.missing, event.missing),
    proposals: add(known.proposals, event.proposal),
    templates: add(known.templates, event.template),
    prints: add(known.prints, event.print),
    circuits: add(known.circuits, event.circuit),
  }
}
