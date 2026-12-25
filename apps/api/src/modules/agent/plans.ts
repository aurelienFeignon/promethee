import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  maxPendingProposals,
  maxPlanSteps,
  planHazardSchema,
  taskModeSchema,
} from '@promethee/contracts'
import type {
  ApiErrorCode,
  LessonRef,
  PlanDecision,
  PlanHazard,
  PlanProposal,
  PlanStep,
  PlanStepInput,
  ProjectTask,
  TaskMode,
} from '@promethee/contracts'
import { boardVersion } from '@promethee/database'
import type {
  CurriculumRepository,
  PlannedTask,
  PlansRepository,
  ProjectsRepository,
} from '@promethee/database'
import { can, isAdult, toActor } from '../access/access.js'
import type { AccessContext, Actor } from '../access/access.js'
import { autonomyAllowed } from '../auth/age.js'
import { serializeTasks } from '../projects/read.js'
import { stepHazard, stepMode, stepText } from '../projects/steps.js'

/**
 * Plans of projects proposed by the assistant (ADR 0006, T6), apart from
 * Fastify. `plan_propose` stores a draft and creates nothing: the steps
 * wait in the card « À valider » of the project. A decision takes them all
 * at once and is checked again in full: the rights of the account, the
 * mode and the hazard of each step, the adult's presence and the version
 * of the board. These decisions do not count in the budget of the
 * confirmations of irreversible gestures (ADR 0003, D4A).
 */

/** What the plans read and write. */
export interface PlanSources {
  plans: Pick<
    PlansRepository,
    'board' | 'pendingCount' | 'create' | 'listPending' | 'find' | 'decide'
  >
  projects: Pick<ProjectsRepository, 'lessonsOf'>
  curriculum: Pick<CurriculumRepository, 'findPublishedLessonId'>
}

/** A step as the proposal keeps it, with its decision once taken. */
const storedStepSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  phase: z.string().nullable(),
  position: z.number().int().min(0),
  lessonId: z.string().nullable(),
  mode: taskModeSchema,
  hazard: planHazardSchema.nullable(),
  decision: z.enum(['ACCEPTED', 'REFUSED']).nullable(),
  taskId: z.uuid().nullable(),
})
const storedStepsSchema = z.array(storedStepSchema).max(maxPlanSteps)
type StoredStep = z.infer<typeof storedStepSchema>

type ProposalRecord = NonNullable<Awaited<ReturnType<PlansRepository['find']>>>

/** A refusal of the API, as the route sends it. */
export interface PlanRefusal {
  refused: true
  status: 400 | 403 | 404 | 409 | 429
  code: ApiErrorCode
  params?: Record<string, string | number>
  retryAfter?: number
}
const refuse = (
  status: PlanRefusal['status'],
  code: ApiErrorCode,
  params?: PlanRefusal['params'],
): PlanRefusal => ({
  refused: true,
  status,
  code,
  ...(params && { params }),
})
export const isPlanRefusal = (value: unknown): value is PlanRefusal =>
  typeof value === 'object' && value !== null && 'refused' in value

/** The mode and the hazard of a step, from its text only. */
export function classifyStep(step: {
  title: string
  description?: string | null
  phase?: string | null
}): { mode: TaskMode; hazard: PlanHazard | null } {
  const text = stepText(step)
  return { mode: stepMode(text), hazard: stepHazard(text) }
}

/**
 * The proposal still stands: its author still holds `ai.plan.propose`,
 * whatever the mode of its session. A right revoked cancels the proposals
 * waiting (ADR 0006, « Un privilège retiré … annule les propositions »).
 */
const authorHolds = (proposal: ProposalRecord) =>
  can(toActor(proposal.author), 'ai.plan.propose', { adultPresent: true })

/**
 * The viewer sees a proposal: its author, an adult for another adult's,
 * and a guardian linked to the child whose assistant proposed it.
 */
function visibleTo(viewer: Actor, proposal: ProposalRecord) {
  if (proposal.authorId === viewer.id) return true
  if (!isAdult(viewer)) return false
  return proposal.author.role === 'CHILD'
    ? viewer.childIds.includes(proposal.authorId)
    : true
}

/** The learner whose lessons count: a child viewer, or the child author. */
const learnerOf = (viewer: Actor, proposal: ProposalRecord) =>
  !isAdult(viewer) || proposal.author.role !== 'CHILD'
    ? viewer.id
    : proposal.authorId

/** The child may add the steps « Je fais seul » alone (A3: from 9). */
const childSelfApplies = (viewer: Actor, now: Date) =>
  viewer.planSelfApply === true && autonomyAllowed(viewer.birth, now)

/**
 * Whether the viewer needs its adult to accept a step: never for an adult;
 * for a child, unless the step is « Je fais seul », its lesson is done and
 * its parent let it add such steps alone (ADR 0003, D4A).
 */
function adultRequired(
  viewer: Actor,
  step: Pick<StoredStep, 'mode' | 'lessonId'>,
  lessonDone: boolean,
  now: Date,
) {
  if (isAdult(viewer)) return false
  return (
    step.mode !== 'SOLO' ||
    (step.lessonId !== null && !lessonDone) ||
    !childSelfApplies(viewer, now)
  )
}

const parseSteps = (json: string) => storedStepsSchema.parse(JSON.parse(json))

export interface PlanServiceOptions {
  sources: PlanSources
  now?: () => Date
}

export function createPlanService({
  sources,
  now = () => new Date(),
}: PlanServiceOptions) {
  /** The lessons of `ids`, by id, with whether `learner` finished them. */
  async function lessonsFor(
    ids: readonly (string | null)[],
    learner: string,
    locale: 'fr' | 'en',
  ) {
    const wanted = [...new Set(ids.filter((id): id is string => id !== null))]
    const lessons = await sources.projects.lessonsOf(wanted, [learner])
    return new Map(
      lessons.map((lesson) => {
        const title =
          lesson.translations.find((entry) => entry.locale === locale) ??
          lesson.translations[0]
        return [
          lesson.id,
          {
            courseSlug: lesson.module.course.slug,
            moduleSlug: lesson.module.slug,
            lessonSlug: lesson.slug,
            title: title?.title ?? lesson.slug,
            completed: lesson.completions.length > 0,
          },
        ]
      }),
    )
  }

  /** A proposal as the card shows it to the viewer. */
  async function serialize(
    viewer: Actor,
    proposal: ProposalRecord,
    locale: 'fr' | 'en',
  ): Promise<PlanProposal> {
    const steps = parseSteps(proposal.steps)
    const lessons = await lessonsFor(
      steps.map(({ lessonId }) => lessonId),
      learnerOf(viewer, proposal),
      locale,
    )
    const at = now()
    return {
      id: proposal.id,
      projectId: proposal.projectId,
      author: proposal.author.displayName,
      createdAt: proposal.createdAt.toISOString(),
      steps: steps.map((step): PlanStep => {
        const lesson = step.lessonId ? lessons.get(step.lessonId) : undefined
        return {
          id: step.id,
          title: step.title,
          description: step.description,
          phase: step.phase,
          position: step.position,
          mode: step.mode,
          hazard: step.hazard,
          lesson: lesson ?? null,
          adultRequired: adultRequired(
            viewer,
            step,
            lesson?.completed ?? false,
            at,
          ),
        }
      }),
    }
  }

  return {
    /**
     * Stores the draft of `plan_propose` for `actor`: each step gets its
     * mode and its hazard from the API, its position after the board, and
     * its lesson resolved among the published ones. Nothing is created.
     * Every step refused stores nothing: the result says why.
     */
    async propose(
      actor: Actor,
      input: { projectId: string; steps: readonly PlanStepInput[] },
      conversationId: string | null,
    ) {
      const board = await sources.plans.board(input.projectId)
      if (!board) return { ok: false as const, error: 'NOT_FOUND' as const }
      if (
        (await sources.plans.pendingCount(input.projectId)) >=
        maxPendingProposals
      )
        return { ok: false as const, error: 'LIMIT' as const }
      const lessonIds: (string | null)[] = []
      for (const { lesson } of input.steps) {
        if (!lesson) {
          lessonIds.push(null)
          continue
        }
        const found = await sources.curriculum.findPublishedLessonId(
          lesson.courseSlug,
          lesson.moduleSlug,
          lesson.lessonSlug,
          now(),
        )
        if (!found) return { ok: false as const, error: 'NOT_FOUND' as const }
        lessonIds.push(found.id)
      }
      const next =
        Math.max(
          board.tasks.length - 1,
          ...board.tasks.map(({ position }) => position ?? -1),
        ) + 1
      const steps: StoredStep[] = input.steps.map((step, index) => ({
        id: randomUUID(),
        title: step.title,
        description: step.description || null,
        phase: step.phase ?? null,
        position: next + index,
        lessonId: lessonIds[index] ?? null,
        ...classifyStep(step),
        decision: null,
        taskId: null,
      }))
      const open = steps.some(({ hazard }) => hazard === null)
      const proposal = open
        ? await sources.plans.create({
            id: randomUUID(),
            projectId: input.projectId,
            authorId: actor.id,
            conversationId,
            boardVersion: boardVersion(board.tasks),
            steps: JSON.stringify(steps),
            now: now(),
          })
        : null
      return {
        ok: true as const,
        proposalId: proposal?.id ?? null,
        projectId: input.projectId,
        steps,
        lessons: input.steps.map(
          ({ lesson }) => lesson ?? null,
        ) as (LessonRef | null)[],
      }
    },

    /** The proposals of a project waiting for the viewer, oldest first. */
    async list(viewer: Actor, projectId: string, locale: 'fr' | 'en') {
      const pending = await sources.plans.listPending(projectId)
      const shown = pending.filter(
        (proposal) => visibleTo(viewer, proposal) && authorHolds(proposal),
      )
      return Promise.all(
        shown.map((proposal) => serialize(viewer, proposal, locale)),
      )
    },

    /**
     * Decides a proposal all at once, every step accepted or refused, and
     * checks everything again: the proposal stands and waits, each step
     * once, no hazard (read again from the text), the stricter mode, the
     * right to write the tasks and, for a step that needs it, the adult's
     * presence proven by `confirmAdult`. A board that moved since the
     * proposal refuses the decision (409 `CONFLICT`).
     */
    async decide(
      viewer: Actor,
      projectId: string,
      proposalId: string,
      decision: PlanDecision,
      {
        locale,
        confirmAdult,
      }: {
        locale: 'fr' | 'en'
        /** Checks the parent code typed on the child's device. */
        confirmAdult: (code: string) => Promise<PlanRefusal | null>
      },
    ): Promise<PlanRefusal | { created: ProjectTask[] }> {
      const proposal = await sources.plans.find(proposalId, projectId)
      if (!proposal || !visibleTo(viewer, proposal))
        return refuse(404, 'NOT_FOUND')
      if (proposal.status !== 'PENDING' || !authorHolds(proposal))
        return refuse(409, 'PROPOSAL_CLOSED')
      const steps = parseSteps(proposal.steps)
      const chosen = new Map(
        decision.steps.map(({ id, accept }) => [id, accept]),
      )
      if (
        chosen.size !== decision.steps.length ||
        chosen.size !== steps.length ||
        steps.some(({ id }) => !chosen.has(id))
      )
        return refuse(400, 'INVALID_REQUEST')
      const accepted = steps.filter(({ id }) => chosen.get(id))
      // Read again from the text: a list grown since refuses it too.
      for (const step of accepted) {
        const hazard = step.hazard ?? classifyStep(step).hazard
        if (hazard) return refuse(409, 'HAZARD_REFUSED', { hazard })
      }
      const lessons = await lessonsFor(
        accepted.map(({ lessonId }) => lessonId),
        learnerOf(viewer, proposal),
        locale,
      )
      const at = now()
      const planned: PlannedTask[] = accepted.map((step) => {
        const mode =
          step.mode === 'WITH_ADULT' || classifyStep(step).mode === 'WITH_ADULT'
            ? 'WITH_ADULT'
            : 'SOLO'
        return {
          id: randomUUID(),
          title: step.title,
          description: step.description,
          phase: step.phase,
          position: step.position,
          // A lesson no longer published is no longer linked.
          lessonId:
            step.lessonId && lessons.has(step.lessonId) ? step.lessonId : null,
          mode,
        }
      })
      const access: AccessContext = {}
      const needsAdult = accepted.some((step, index) =>
        adultRequired(
          viewer,
          { ...step, mode: planned[index]!.mode },
          step.lessonId
            ? (lessons.get(step.lessonId)?.completed ?? false)
            : true,
          at,
        ),
      )
      if (needsAdult) {
        if (!decision.parentCode) return refuse(403, 'ADULT_REQUIRED')
        const refused = await confirmAdult(decision.parentCode)
        if (refused) return refused
        access.adultPresent = true
      }
      if (accepted.length > 0 && !can(viewer, 'projects.tasks.write', access))
        return refuse(403, 'PRIVILEGE_REQUIRED', {
          privilege: 'projects.tasks.write',
        })
      const ids = new Map(
        accepted.map((step, index) => [step.id, planned[index]!.id]),
      )
      const decided = steps.map((step) => ({
        ...step,
        decision: chosen.get(step.id)
          ? ('ACCEPTED' as const)
          : ('REFUSED' as const),
        taskId: ids.get(step.id) ?? null,
      }))
      const result = await sources.plans.decide({
        id: proposalId,
        projectId,
        tasks: planned,
        steps: JSON.stringify(decided),
        decidedById: viewer.id,
        now: at,
      })
      if (result.result === 'CLOSED') return refuse(409, 'PROPOSAL_CLOSED')
      if (result.result === 'CONFLICT') return refuse(409, 'CONFLICT')
      return {
        created: await serializeTasks(sources.projects, result.created, {
          id: viewer.id,
          locale,
        }),
      }
    },
  }
}

export type PlanService = ReturnType<typeof createPlanService>
