import { z } from 'zod'
import { maxParentCodeInput } from './accounts.js'
import {
  lessonRefSchema,
  taskLessonSchema,
  taskModeSchema,
  taskSchema,
} from './projects.js'

/**
 * Plans of projects proposed by the assistant (ADR 0006, T6). The tool
 * `plan_propose` stores a draft and creates nothing: its steps wait in the
 * card « À valider », where an adult, or the child for a step « Je fais
 * seul » when its parent allows it, accepts or refuses each of them, all
 * at once. The mode of a step and its hazard come from the API, never
 * from the model.
 */

/**
 * Families of hazard refused to a child in a plan (ADR 0006, D7A and D8A;
 * ADR 0003, closed list): anything beyond extra-low voltage, a bare Li-ion
 * cell, a LiPo, chemical etching and machining. A step that names one is
 * kept in the proposal as refused, and can never be accepted.
 */
export const planHazards = [
  'mains-voltage',
  'li-ion',
  'lipo',
  'chemical-etch',
  'machining',
] as const
export const planHazardSchema = z.enum(planHazards)
export type PlanHazard = z.infer<typeof planHazardSchema>

/** Steps of one proposal at most. */
export const maxPlanSteps = 12
/** Proposals waiting in a project at most: past them, the tool answers LIMIT. */
export const maxPendingProposals = 5
/** Longest description of a step, in characters. */
export const maxPlanStepDescription = 500
/** Longest phase of a step, in characters. */
export const maxPlanPhase = 40

/** A step as the model writes it: never its mode, which the API computes. */
export const planStepInputSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(maxPlanStepDescription).optional(),
    phase: z.string().trim().min(1).max(maxPlanPhase).optional(),
    lesson: lessonRefSchema.optional(),
  })
  .strict()
export type PlanStepInput = z.infer<typeof planStepInputSchema>

export const planProposeInputSchema = z
  .object({
    projectId: z.uuid(),
    steps: z.array(planStepInputSchema).min(1).max(maxPlanSteps),
  })
  .strict()

/** A step of a proposal: the element of its diff, a task to add. */
export const planStepSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  phase: z.string().nullable(),
  /** Its place after the tasks of the board, as the API counted it. */
  position: z.number().int().min(0),
  mode: taskModeSchema,
  /** The hazard that refuses it, or null. */
  hazard: planHazardSchema.nullable(),
  lesson: taskLessonSchema.nullable(),
  /**
   * The viewer must have the adult with it to accept the step: always for
   * a child, except a step « Je fais seul » whose lesson is done, when its
   * parent allowed it to add them alone. Never for an adult.
   */
  adultRequired: z.boolean(),
})
export type PlanStep = z.infer<typeof planStepSchema>

export const planProposalSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  /** Display name of the account whose assistant proposed it. */
  author: z.string(),
  createdAt: z.iso.datetime(),
  steps: z.array(planStepSchema).max(maxPlanSteps),
})
export type PlanProposal = z.infer<typeof planProposalSchema>

/** The card « À valider » of a project, for the viewer. */
export const planProposalsSchema = z.object({
  proposals: z.array(planProposalSchema).max(maxPendingProposals),
})
export type PlanProposals = z.infer<typeof planProposalsSchema>

/**
 * The decision on a proposal, taken all at once: every step accepted or
 * refused. A child adds the parent code for a step that needs its adult.
 */
export const planDecisionSchema = z
  .object({
    steps: z
      .array(z.object({ id: z.uuid(), accept: z.boolean() }).strict())
      .min(1)
      .max(maxPlanSteps),
    parentCode: z.string().min(1).max(maxParentCodeInput).optional(),
  })
  .strict()
export type PlanDecision = z.input<typeof planDecisionSchema>

/** The tasks the decision created, in the order of the plan. */
export const planDecisionResultSchema = z.object({
  created: z.array(taskSchema).max(maxPlanSteps),
})
export type PlanDecisionResult = z.infer<typeof planDecisionResultSchema>

/**
 * What the panel shows of a `plan_propose` call: the proposal stored, its
 * steps waiting and refused. The steps themselves are read on the project.
 */
export const agentProposalNoticeSchema = z.object({
  projectId: z.uuid(),
  proposalId: z.uuid().nullable(),
  pending: z.number().int().min(0).max(maxPlanSteps),
  refused: z.number().int().min(0).max(maxPlanSteps),
})
export type AgentProposalNotice = z.infer<typeof agentProposalNoticeSchema>
