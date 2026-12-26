import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  maxPendingProposals,
  maxPlanStepsFor,
  planHazardSchema,
  taskModeSchema,
} from '@promethee/contracts'
import type {
  LessonRef,
  PlanDecision,
  PlanHazard,
  PlanProposal,
  PlanStep,
  PlanStepInput,
  ProjectTask,
  TaskLesson,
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
import { serializeTasks, toTaskLesson } from '../projects/read.js'
import {
  stepHazard,
  stepMode,
  stepText,
  visibleText,
} from '../projects/steps.js'
import { affirmsSafety, ageRangeOf, maskPersonalData } from './child.js'
import { refuse } from '../refusal.js'
import type { Refusal } from '../refusal.js'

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
    'board' | 'create' | 'listPending' | 'find' | 'decide'
  >
  projects: Pick<ProjectsRepository, 'lessonsOf' | 'birthsOf'>
  curriculum: Pick<CurriculumRepository, 'findPublishedLessons'>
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
const storedStepsSchema = z.array(storedStepSchema)
type StoredStep = z.infer<typeof storedStepSchema>

type ProposalRecord = NonNullable<Awaited<ReturnType<PlansRepository['find']>>>

/** A child under 9, or of unknown age (A3): its steps are done with the adult. */
const isYoungChild = (actor: Actor, now: Date) =>
  !isAdult(actor) && !autonomyAllowed(actor.birth, now)

/**
 * The mode and the hazard of a step, from its text only: a text that
 * plainly claims a gesture is safe is refused (`stepHazard`), a softer
 * claim (« safely », « pas de risque ») asks the adult, and a step for a
 * young child is always done with the adult.
 */
export function classifyStep(
  step: { title: string; description?: string | null; phase?: string | null },
  young = false,
): { mode: TaskMode; hazard: PlanHazard | null } {
  const text = stepText(step)
  const hazard = stepHazard(text)
  const careful = young || hazard !== null || affirmsSafety(visibleText(text))
  return { mode: careful ? 'WITH_ADULT' : stepMode(text), hazard }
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
 * for a child, unless the step is « Je fais seul », linked to a lesson it
 * finished, its parent let it add such steps alone and it may write the
 * tasks without its adult (ADR 0003, D4A).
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
    step.lessonId === null ||
    !lessonDone ||
    !childSelfApplies(viewer, now) ||
    !can(viewer, 'projects.tasks.write', {})
  )
}

/** The title an `unsafe-claim` step is shown with, instead of its own. */
const setAside = {
  fr: 'Étape écartée par l’atelier',
  en: 'Step set aside by the workshop',
}

const parseSteps = (json: string) => storedStepsSchema.parse(JSON.parse(json))

const lessonKey = ({ courseSlug, moduleSlug, lessonSlug }: LessonRef) =>
  `${courseSlug}/${moduleSlug}/${lessonSlug}`

/** What `propose` answers: the draft stored, or why it is not. */
export type Proposed =
  | { ok: false; error: 'NOT_FOUND' | 'LIMIT' | 'TOO_MANY_STEPS' }
  | {
      ok: true
      proposalId: string | null
      projectId: string
      steps: StoredStep[]
      lessons: (LessonRef | null)[]
    }

export interface PlanServiceOptions {
  sources: PlanSources
  now?: () => Date
}

export function createPlanService({
  sources,
  now = () => new Date(),
}: PlanServiceOptions) {
  /**
   * The lessons of `ids`, by id, in one read, as `learnerOf` each sees
   * them: with whether it finished them.
   */
  async function lessonsFor(
    ids: readonly (string | null)[],
    learners: readonly string[],
  ) {
    const wanted = [...new Set(ids.filter((id): id is string => id !== null))]
    const lessons = await sources.projects.lessonsOf(wanted, [
      ...new Set(learners),
    ])
    return new Map(lessons.map((lesson) => [lesson.id, lesson]))
  }

  return {
    /**
     * Stores the draft of `plan_propose` for `actor`: each step gets its
     * mode and its hazard from the API, its texts masked, its position
     * after the board, and its lesson resolved among the published ones.
     * Nothing is created. A child proposes as many steps as its age
     * allows. Every step refused stores nothing: the result says why.
     */
    async propose(
      actor: Actor,
      input: { projectId: string; steps: readonly PlanStepInput[] },
      {
        conversationId,
        locale,
      }: { conversationId: string | null; locale: 'fr' | 'en' },
    ): Promise<Proposed> {
      const at = now()
      const child = !isAdult(actor)
      if (
        input.steps.length > maxPlanStepsFor(ageRangeOf(actor.birth, at), child)
      )
        return { ok: false, error: 'TOO_MANY_STEPS' }
      const board = await sources.plans.board(input.projectId)
      if (!board) return { ok: false, error: 'NOT_FOUND' }
      const refs = input.steps.flatMap(({ lesson }) => (lesson ? [lesson] : []))
      const found = new Map(
        (await sources.curriculum.findPublishedLessons(refs, at)).map(
          (lesson) => [
            lessonKey({
              courseSlug: lesson.module.course.slug,
              moduleSlug: lesson.module.slug,
              lessonSlug: lesson.slug,
            }),
            lesson.id,
          ],
        ),
      )
      if (refs.some((ref) => !found.has(lessonKey(ref))))
        return { ok: false, error: 'NOT_FOUND' }
      const next =
        Math.max(
          board.tasks.length - 1,
          ...board.tasks.map(({ position }) => position ?? -1),
        ) + 1
      const mask = (text: string) => maskPersonalData(text, locale)
      const young = isYoungChild(actor, at)
      const steps = input.steps.map((step, index): StoredStep => {
        const masked = {
          title: mask(step.title),
          description: step.description ? mask(step.description) : null,
          phase: step.phase ? mask(step.phase) : null,
        }
        return {
          id: randomUUID(),
          ...masked,
          position: next + index,
          lessonId: step.lesson ? found.get(lessonKey(step.lesson))! : null,
          ...classifyStep(masked, young),
          decision: null,
          taskId: null,
        }
      })
      let proposalId: string | null = null
      if (steps.some(({ hazard }) => hazard === null)) {
        const created = await sources.plans.create(
          {
            id: randomUUID(),
            projectId: input.projectId,
            authorId: actor.id,
            conversationId,
            boardVersion: boardVersion(board.tasks),
            steps: JSON.stringify(steps),
            now: at,
          },
          maxPendingProposals,
        )
        if (created.result === 'LIMIT') return { ok: false, error: 'LIMIT' }
        proposalId = created.id
      }
      return {
        ok: true,
        proposalId,
        projectId: input.projectId,
        steps,
        lessons: input.steps.map(({ lesson }) => lesson ?? null),
      }
    },

    /** The proposals of a project waiting for the viewer, oldest first. */
    async list(
      viewer: Actor,
      projectId: string,
      locale: 'fr' | 'en',
    ): Promise<PlanProposal[]> {
      const pending = await sources.plans.listPending(projectId)
      const shown = pending
        .filter(
          (proposal) => visibleTo(viewer, proposal) && authorHolds(proposal),
        )
        .map((proposal) => ({ proposal, steps: parseSteps(proposal.steps) }))
      const lessons = await lessonsFor(
        shown.flatMap(({ steps }) => steps.map(({ lessonId }) => lessonId)),
        shown.map(({ proposal }) => learnerOf(viewer, proposal)),
      )
      const at = now()
      return shown.map(({ proposal, steps }) => {
        const learner = learnerOf(viewer, proposal)
        return {
          id: proposal.id,
          projectId: proposal.projectId,
          author: proposal.author.displayName,
          createdAt: proposal.createdAt.toISOString(),
          steps: steps.map((step): PlanStep => {
            const found = step.lessonId ? lessons.get(step.lessonId) : undefined
            const lesson: TaskLesson | null = found
              ? toTaskLesson(found, locale, learner)
              : null
            // A step that plays down a risk never shows its own words.
            const hidden = step.hazard === 'unsafe-claim'
            return {
              id: step.id,
              title: hidden ? setAside[locale] : step.title,
              description: hidden ? null : step.description,
              phase: hidden ? null : step.phase,
              position: step.position,
              mode: step.mode,
              hazard: step.hazard,
              lesson,
              adultRequired: adultRequired(
                viewer,
                step,
                lesson?.completed ?? false,
                at,
              ),
            }
          }),
        }
      })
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
        confirmAdult: (
          code: string,
        ) => Promise<Refusal | { confirmedBy: string }>
      },
    ): Promise<Refusal | { created: ProjectTask[] }> {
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
      const at = now()
      const young =
        isYoungChild(viewer, at) || isYoungChild(toActor(proposal.author), at)
      // Each step accepted is classified again, once: the stricter wins.
      const accepted = steps
        .filter(({ id }) => chosen.get(id))
        .map((step) => {
          const fresh = classifyStep(step, young)
          return {
            ...step,
            hazard: step.hazard ?? fresh.hazard,
            mode: step.mode === 'WITH_ADULT' ? step.mode : fresh.mode,
          }
        })
      const refused = accepted.find(({ hazard }) => hazard !== null)
      if (refused?.hazard)
        return refuse(409, 'HAZARD_REFUSED', { hazard: refused.hazard })
      const learner = isAdult(viewer) ? learnerOf(viewer, proposal) : viewer.id
      const lessons = await lessonsFor(
        accepted.map(({ lessonId }) => lessonId),
        [learner],
      )
      const done = (lessonId: string | null) => {
        const lesson = lessonId ? lessons.get(lessonId) : undefined
        return lesson
          ? lesson.completions.some(({ userId }) => userId === learner)
          : false
      }
      const access: AccessContext = {}
      let confirmedById: string | null = null
      if (
        accepted.some((step) =>
          adultRequired(viewer, step, done(step.lessonId), at),
        )
      ) {
        if (!decision.parentCode) return refuse(403, 'ADULT_REQUIRED')
        const confirmed = await confirmAdult(decision.parentCode)
        if ('refused' in confirmed) return confirmed
        confirmedById = confirmed.confirmedBy
        access.adultPresent = true
      }
      if (accepted.length > 0 && !can(viewer, 'projects.tasks.write', access))
        return refuse(403, 'PRIVILEGE_REQUIRED', {
          privilege: 'projects.tasks.write',
        })
      const planned: PlannedTask[] = accepted.map((step) => ({
        id: randomUUID(),
        title: step.title,
        description: step.description,
        phase: step.phase,
        position: step.position,
        // A lesson no longer published is no longer linked.
        lessonId:
          step.lessonId && lessons.has(step.lessonId) ? step.lessonId : null,
        mode: step.mode,
      }))
      const taskOf = new Map(
        accepted.map((step, index) => [step.id, planned[index]!.id]),
      )
      const result = await sources.plans.decide({
        id: proposalId,
        projectId,
        tasks: planned,
        steps: JSON.stringify(
          steps.map((step) => ({
            ...step,
            decision: chosen.get(step.id) ? 'ACCEPTED' : 'REFUSED',
            taskId: taskOf.get(step.id) ?? null,
          })),
        ),
        decidedById: viewer.id,
        confirmedById,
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
