import type {
  PlanDecision,
  PlanProposal,
  ProjectTask,
} from '@promethee/contracts'

/**
 * The pure logic of the card « À valider » (ADR 0006, T6), shared by the
 * project page of the site and the project screen of the Android app. No
 * React: each client keeps its own state and rendering. The mode of a
 * step, its hazard and the presence of the adult come from the API: the
 * clients only show them.
 */

/** The page of a project on the site, which holds its card « À valider ». */
export const projectPath = (projectId: string) =>
  `/projects/${encodeURIComponent(projectId)}`

/**
 * The refusals after which the card is read again: it changed meanwhile
 * (proposal closed, hazard read again, board moved).
 */
export const proposalStaleCodes: ReadonlySet<string> = new Set([
  'PROPOSAL_CLOSED',
  'HAZARD_REFUSED',
  'CONFLICT',
])

/** A step ticked needs the adult: the parent code is then asked. */
export const proposalNeedsAdult = (
  proposal: PlanProposal,
  accepted: ReadonlySet<string>,
) => proposal.steps.some((step) => accepted.has(step.id) && step.adultRequired)

/**
 * The decision on a proposal, taken all at once: every step, accepted when
 * ticked, else refused. The parent code goes along only when typed.
 */
export const proposalDecision = (
  proposal: PlanProposal,
  accepted: ReadonlySet<string>,
  parentCode: string,
): PlanDecision => ({
  steps: proposal.steps.map(({ id }) => ({ id, accept: accepted.has(id) })),
  ...(parentCode && { parentCode }),
})

/** The ticked steps with `stepId` ticked or not. */
export function toggledSteps(
  accepted: ReadonlySet<string>,
  stepId: string,
  checked: boolean,
): ReadonlySet<string> {
  const next = new Set(accepted)
  if (checked) next.add(stepId)
  else next.delete(stepId)
  return next
}

/**
 * The stop rule of a step or a task (T6), as the key of its message in
 * `projects`: alone, the child stops at any sign and calls its adult; with
 * the adult and without a lesson to tell it, the adult checks first and
 * again before starting over. Null otherwise, and for a task of before T6.
 */
export function stopRuleOf({
  mode,
  lesson,
}: Pick<ProjectTask, 'mode' | 'lesson'>) {
  if (mode === 'SOLO') return 'taskStopRuleSolo' as const
  if (mode !== 'WITH_ADULT' || lesson) return null
  return 'taskStopRule' as const
}
