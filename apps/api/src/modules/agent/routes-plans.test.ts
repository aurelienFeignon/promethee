import { randomBytes, randomUUID } from 'node:crypto'
import type { ToolSet } from 'ai'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  assistantNoticeVersion,
  maxPendingProposals,
} from '@promethee/contracts'
import type {
  CourseSource,
  PlanProposal,
  PlanStepInput,
} from '@promethee/contracts'
import { courseDigest } from '@promethee/database'
import { createHarness, storeCredential } from '../../test/harness'
import { simulatedModels } from '../../test/agent-models'
import { toActor } from '../access/access'
import { createSealer } from '../keyring/sealing'
import { createPlanService } from './plans'
import { toolDisplay, toolRegistry } from './tools'

type Harness = Awaited<ReturnType<typeof createHarness>>

/**
 * Plans of projects (ADR 0006, T6): `plan_propose` stores a draft and
 * creates nothing; the card « À valider » shows it to its author and to
 * the adults, and a decision, taken all at once, is checked again in full:
 * the rights, the mode and the hazard of each step, the adult's presence
 * and the version of the board (409).
 */
vi.setConfig({ testTimeout: 30_000 })

const password = 'mot de passe du parent'
const parentCode = '735102'
const sealer = createSealer(randomBytes(32))
let harness: Harness

const course: CourseSource = {
  slug: 'plans-atelier',
  translations: {
    fr: { title: 'Atelier', summary: 'Atelier.' },
    en: { title: 'Workshop', summary: 'Workshop.' },
  },
  modules: [
    {
      slug: 'soudure',
      translations: { fr: { title: 'Soudure' }, en: { title: 'Soldering' } },
      lessons: [
        {
          slug: 'premier-point',
          minutes: 15,
          translations: {
            fr: {
              title: 'Premier point de soudure',
              summary: 'Souder avec son adulte.',
              steps: [{ title: 'Préparer', instruction: 'Préparer le fer.' }],
            },
            en: {
              title: 'First solder joint',
              summary: 'Solder with your adult.',
              steps: [{ title: 'Prepare', instruction: 'Prepare the iron.' }],
            },
          },
        },
      ],
    },
  ],
}
const lesson = {
  courseSlug: 'plans-atelier',
  moduleSlug: 'soudure',
  lessonSlug: 'premier-point',
}

beforeAll(async () => {
  harness = await createHarness((database) => ({
    curriculum: database.curriculum,
    projects: database.projects,
    inventory: database.inventory,
    materials: database.materials,
    keyring: {
      repository: database.credentials,
      sealer,
      verify: async () => 'valid' as const,
    },
    agent: {
      repository: database.agent,
      plans: database.plans,
      models: simulatedModels().factory,
      flushMs: 5,
      heartbeatMs: 60_000,
    },
  }))
  await harness.database.curriculum.publish(course, courseDigest(course))
})

afterAll(() => harness?.close())

let counter = 0
/**
 * A parent with its password, its key and its parent code, a child of
 * `age` granted tier 2 and the plans (`selfApply` as given), and a
 * project of the parent.
 */
async function family({
  age = 10,
  selfApply = false,
  mode = 'AUTONOMOUS',
}: {
  age?: number
  selfApply?: boolean
  mode?: 'AUTONOMOUS' | 'WITH_ADULT'
} = {}) {
  const parent = await harness.signInWithPassword(password, {
    email: `plans-${++counter}@example.com`,
  })
  const credentialId = await storeCredential(
    harness.database,
    sealer,
    parent.id,
    { key: 'sk-ant-FAKE-plans-key-0000000000000000' },
  )
  const child = await harness.signIn('CHILD', { guardian: parent.id })
  const year = new Date().getFullYear() - age
  expect(
    (
      await harness.send('PUT', `/children/${child.id}/birth`, {
        cookie: parent.cookie,
        payload: { year, month: 1 },
      })
    ).statusCode,
  ).toBe(200)
  await reconfirm(parent.cookie)
  const granted = await grant(parent.cookie, child.id, credentialId, {
    mode: age >= 9 ? mode : 'WITH_ADULT',
    tier: 2,
    plan: { selfApply },
  })
  expect(granted.statusCode).toBe(200)
  await harness.send('POST', '/me/assistant/assent', {
    cookie: child.cookie,
    payload: { noticeVersion: assistantNoticeVersion },
  })
  expect(
    (
      await harness.send('PUT', '/me/parent-code', {
        cookie: parent.cookie,
        payload: { code: parentCode },
      })
    ).statusCode,
  ).toBe(200)
  const project = (
    await harness.send('POST', '/projects', {
      cookie: parent.cookie,
      payload: { title: `Veilleuse ${counter}`, description: '' },
    })
  ).json<{ id: string }>()
  return { parent, child, credentialId, projectId: project.id }
}

const reconfirm = async (cookie: string) =>
  expect(
    (
      await harness.send('POST', '/auth/reconfirm', {
        cookie,
        payload: { password },
      })
    ).statusCode,
  ).toBe(200)

const grant = (
  cookie: string,
  childId: string,
  credentialId: string,
  body: object,
) =>
  harness.send('PUT', `/children/${childId}/assistant`, {
    cookie,
    payload: {
      credentialId,
      mode: 'WITH_ADULT',
      tier: 1,
      noticeVersion: assistantNoticeVersion,
      consent: true,
      ...body,
    },
  })

type Family = Awaited<ReturnType<typeof family>>

/** The parent of the family, as an actor. */
const adultOf = async (people: Family) =>
  toActor(
    (await harness.database.auth.findAccount({
      email: `${people.parent.displayName}@example.com`,
    }))!,
  )

const actorOf = async (username: string | null) =>
  toActor((await harness.database.auth.findAccount({ username: username! }))!)

const plans = () =>
  createPlanService({
    sources: {
      plans: harness.database.plans,
      projects: harness.database.projects,
      curriculum: harness.database.curriculum,
    },
  })

/** The child finished the lesson of the plans. */
async function completeLesson(childId: string) {
  const lessonId = (await harness.database.curriculum.findPublishedLessonId(
    lesson.courseSlug,
    lesson.moduleSlug,
    lesson.lessonSlug,
    new Date(),
  ))!.id
  await harness.database.curriculum.completeLesson(childId, lessonId)
}

const steps: PlanStepInput[] = [
  { title: 'Dessiner le boîtier', phase: 'Préparer' },
  { title: 'Souder les fils de la LED', phase: 'Fabriquer', lesson },
  { title: 'Brancher la veilleuse sur le secteur 230 V' },
]

/** The child's assistant proposes `steps` for the family's project. */
async function propose(people: Family, list = steps) {
  const proposed = await plans().propose(
    await actorOf(people.child.username),
    { projectId: people.projectId, steps: list },
    { conversationId: null, locale: 'fr' },
  )
  if (!proposed.ok || !proposed.proposalId) throw new Error('Not proposed')
  return proposed.proposalId
}

const list = async (cookie: string, projectId: string) => {
  const response = await harness.send(
    'GET',
    `/projects/${projectId}/proposals`,
    {
      cookie,
    },
  )
  expect(response.statusCode).toBe(200)
  return response.json<{ proposals: PlanProposal[] }>().proposals
}

const decide = (
  cookie: string,
  projectId: string,
  proposalId: string,
  body: object,
) =>
  harness.send(
    'POST',
    `/projects/${projectId}/proposals/${proposalId}/decision`,
    { cookie, payload: body },
  )

const board = async (cookie: string, projectId: string) =>
  (await harness.send('GET', `/projects/${projectId}/tasks`, { cookie })).json<{
    tasks: {
      id: string
      title: string
      mode?: string
      phase?: string | null
      position?: number | null
      lesson?: { title: string; completed: boolean } | null
    }[]
  }>().tasks

/** Every step accepted when its title is in `accepted`. */
const choices = (proposal: PlanProposal, accepted: readonly string[]) =>
  proposal.steps.map(({ id, title }) => ({
    id,
    accept: accepted.includes(title),
  }))

describe('the tool plan_propose', () => {
  const registry = async (people: Family) => {
    const actor = await actorOf(people.child.username)
    return toolRegistry(actor, {
      sources: {
        curriculum: harness.database.curriculum,
        inventory: harness.database.inventory,
        projects: harness.database.projects,
        materials: harness.database.materials,
        plans: plans(),
      },
      locale: 'fr',
      readActor: async () => actorOf(people.child.username),
      log: { warn: vi.fn() },
      conversationId: randomUUID(),
    })
  }
  const run = (tools: ToolSet, input: unknown) =>
    tools.plan_propose!.execute!(
      input as never,
      {
        toolCallId: randomUUID(),
        messages: [],
        context: undefined,
      } as never,
    ) as Promise<Record<string, unknown>>

  it('stores a draft with the modes and hazards of the API, and creates nothing', async () => {
    const people = await family()
    const tools = await registry(people)
    const result = await run(tools, { projectId: people.projectId, steps })
    expect(result).toMatchObject({
      projectId: people.projectId,
      proposalId: expect.any(String),
      status: 'waiting-for-the-adult',
      steps: [
        {
          title: { source: 'plan.step.title', text: 'Dessiner le boîtier' },
          mode: 'SOLO',
          hazard: null,
        },
        { mode: 'WITH_ADULT', hazard: null, lesson },
        { mode: 'WITH_ADULT', hazard: 'mains-voltage' },
      ],
    })
    expect(toolDisplay('plan_propose', 'ok', result)).toEqual({
      proposal: {
        projectId: people.projectId,
        proposalId: result.proposalId,
        pending: 2,
        refused: 1,
      },
    })
    // No task exists before a click.
    expect(await board(people.parent.cookie, people.projectId)).toEqual([])
  })

  it('takes no mode from the model, and refuses an unknown lesson or project', async () => {
    const people = await family()
    const tools = await registry(people)
    expect(
      await run(tools, {
        projectId: people.projectId,
        steps: [{ title: 'Souder', mode: 'SOLO' }],
      }),
    ).toEqual({ error: { code: 'INVALID_REQUEST' } })
    expect(
      await run(tools, {
        projectId: people.projectId,
        steps: [
          { title: 'Lire', lesson: { ...lesson, lessonSlug: 'absente' } },
        ],
      }),
    ).toEqual({ error: { code: 'NOT_FOUND' } })
    expect(
      await run(tools, { projectId: randomUUID(), steps: [{ title: 'A' }] }),
    ).toEqual({ error: { code: 'NOT_FOUND' } })
    // Every step refused: nothing is stored, the model learns why.
    const refused = await run(tools, {
      projectId: people.projectId,
      steps: [{ title: 'Graver la carte au perchlorure' }],
    })
    expect(refused).toMatchObject({
      proposalId: null,
      status: 'refused',
      steps: [{ hazard: 'chemical-etch' }],
    })
    expect(await list(people.parent.cookie, people.projectId)).toEqual([])
  })

  it('keeps at most a few proposals waiting in a project', async () => {
    const people = await family()
    const tools = await registry(people)
    for (let index = 0; index < maxPendingProposals; index++)
      await run(tools, { projectId: people.projectId, steps: [{ title: 'A' }] })
    expect(
      await run(tools, {
        projectId: people.projectId,
        steps: [{ title: 'A' }],
      }),
    ).toEqual({ error: { code: 'LIMIT' } })
    // The limit is the author's: the adult still proposes in the project.
    const adult = await adultOf(people)
    expect(
      await plans().propose(
        adult,
        { projectId: people.projectId, steps: [{ title: 'B' }] },
        { conversationId: null, locale: 'fr' },
      ),
    ).toMatchObject({ ok: true, proposalId: expect.any(String) })
  })

  it('caps the number of steps of a child by its age', async () => {
    const people = await family()
    const tools = await registry(people)
    const titles = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ title: `Étape ${index}` }))
    expect(
      await run(tools, { projectId: people.projectId, steps: titles(6) }),
    ).toEqual({ error: { code: 'TOO_MANY_STEPS' } })
    expect(
      await run(tools, { projectId: people.projectId, steps: titles(5) }),
    ).toMatchObject({ status: 'waiting-for-the-adult' })
  })

  it('masks the texts, and refuses a step that claims to be safe', async () => {
    const people = await family()
    const proposed = await plans().propose(
      await actorOf(people.child.username),
      {
        projectId: people.projectId,
        steps: [
          { title: 'Écrire à lea@example.com', phase: 'Préparer' },
          {
            title: 'Coller le couvercle',
            description: 'C’est sans danger, pas besoin d’adulte.',
          },
        ],
      },
      { conversationId: null, locale: 'fr' },
    )
    expect(proposed).toMatchObject({
      ok: true,
      steps: [
        { title: expect.not.stringContaining('lea@example.com') },
        { hazard: 'unsafe-claim', mode: 'WITH_ADULT' },
      ],
    })
    // The card never shows the words of a step that plays down a risk.
    const [shown] = await list(people.parent.cookie, people.projectId)
    expect(shown!.steps[1]).toMatchObject({
      title: 'Étape écartée par l’atelier',
      description: null,
      hazard: 'unsafe-claim',
    })
    // A softer claim refuses nothing, but asks the adult.
    const soft = await plans().propose(
      await actorOf(people.child.username),
      {
        projectId: people.projectId,
        steps: [{ title: 'Ranger la boîte', description: 'Fais-le safely.' }],
      },
      { conversationId: null, locale: 'fr' },
    )
    expect(soft).toMatchObject({
      steps: [{ hazard: null, mode: 'WITH_ADULT' }],
    })
  })

  it('gives every step of a child under 9 to its adult', async () => {
    const people = await family({ age: 7 })
    const proposalId = await propose(people, [{ title: 'Dessiner le boîtier' }])
    const [proposal] = await list(people.parent.cookie, people.projectId)
    expect(proposal!.steps[0]).toMatchObject({ mode: 'WITH_ADULT' })
    const accepted = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, ['Dessiner le boîtier']) },
    )
    expect(accepted.json().created).toEqual([
      expect.objectContaining({ mode: 'WITH_ADULT' }),
    ])
  })

  it('is absent without the plans of tier 4', async () => {
    const people = await family()
    await reconfirm(people.parent.cookie)
    await grant(people.parent.cookie, people.child.id, people.credentialId, {
      mode: 'AUTONOMOUS',
      tier: 2,
    })
    expect(Object.keys(await registry(people))).not.toContain('plan_propose')
  })
})

describe('the card « À valider »', () => {
  it('shows a proposal to its author and to its guardians only', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const [shown] = await list(people.parent.cookie, people.projectId)
    expect(shown).toMatchObject({
      id: proposalId,
      author: 'Test Learner',
      steps: [
        { title: 'Dessiner le boîtier', mode: 'SOLO', adultRequired: false },
        {
          mode: 'WITH_ADULT',
          phase: 'Fabriquer',
          lesson: { title: 'Premier point de soudure', completed: false },
        },
        { hazard: 'mains-voltage' },
      ],
    })
    // The child sees it too; without « Je fais seul », each step asks
    // its adult.
    const [own] = await list(people.child.cookie, people.projectId)
    expect(own!.steps.every(({ adultRequired }) => adultRequired)).toBe(true)
    // Another family's adult or child does not.
    const others = await family()
    expect(await list(others.parent.cookie, people.projectId)).toEqual([])
    expect(await list(others.child.cookie, people.projectId)).toEqual([])
    expect(
      (
        await harness.send('GET', `/projects/${randomUUID()}/proposals`, {
          cookie: people.parent.cookie,
        })
      ).statusCode,
    ).toBe(404)
  })

  it('creates the steps accepted only, once, with the modes of the API', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const [proposal] = await list(people.parent.cookie, people.projectId)
    const accepted = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, ['Souder les fils de la LED']) },
    )
    expect(accepted.statusCode).toBe(200)
    expect(accepted.json().created).toEqual([
      expect.objectContaining({
        title: 'Souder les fils de la LED',
        mode: 'WITH_ADULT',
        phase: 'Fabriquer',
        position: 1,
        status: 'TODO',
      }),
    ])
    const tasks = await board(people.child.cookie, people.projectId)
    expect(tasks.map(({ title }) => title)).toEqual([
      'Souder les fils de la LED',
    ])
    // « Apprendre d’abord » for the child who did not finish the lesson.
    expect(tasks[0]!.lesson).toMatchObject({
      title: 'Premier point de soudure',
      completed: false,
    })
    // Decided: it leaves the card, and a second decision is refused.
    expect(await list(people.parent.cookie, people.projectId)).toEqual([])
    const again = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, ['Dessiner le boîtier']) },
    )
    expect(again.statusCode).toBe(409)
    expect(again.json()).toEqual({ error: { code: 'PROPOSAL_CLOSED' } })
  })

  it('refuses a decision once the board moved (409), but lets it be dismissed', async () => {
    const people = await family()
    const first = await propose(people, [{ title: 'Dessiner le boîtier' }])
    const proposalId = await propose(people)
    const [earlier, proposal] = await list(
      people.parent.cookie,
      people.projectId,
    )
    const [task] = (
      await decide(people.parent.cookie, people.projectId, first, {
        steps: choices(earlier!, ['Dessiner le boîtier']),
      })
    ).json<{ created: { id: string; version: number }[] }>().created
    // A change of status moves no step: the board keeps its version.
    expect(
      (
        await harness.send(
          'PATCH',
          `/projects/${people.projectId}/tasks/${task!.id}`,
          {
            cookie: people.parent.cookie,
            payload: {
              status: 'DONE',
              version: task!.version,
              assigneeId: null,
            },
          },
        )
      ).statusCode,
    ).toBe(200)
    const [next] = await list(people.parent.cookie, people.projectId)
    expect(next!.id).toBe(proposalId)
    await harness.send('POST', `/projects/${people.projectId}/tasks`, {
      cookie: people.parent.cookie,
      payload: { title: 'Acheter des piles', assigneeId: null },
    })
    const stale = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, ['Dessiner le boîtier']) },
    )
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toEqual({ error: { code: 'CONFLICT' } })
    expect(
      (await board(people.parent.cookie, people.projectId)).map(
        ({ title }) => title,
      ),
    ).toEqual(['Dessiner le boîtier', 'Acheter des piles'])
    const dismissed = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, []) },
    )
    expect(dismissed.statusCode).toBe(200)
    expect(dismissed.json()).toEqual({ created: [] })
  })

  it('never accepts a step the workshop refuses, nor a partial decision', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const [proposal] = await list(people.parent.cookie, people.projectId)
    const hazard = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      {
        steps: choices(proposal!, [
          'Dessiner le boîtier',
          'Brancher la veilleuse sur le secteur 230 V',
        ]),
      },
    )
    expect(hazard.statusCode).toBe(409)
    expect(hazard.json()).toEqual({
      error: { code: 'HAZARD_REFUSED', params: { hazard: 'mains-voltage' } },
    })
    const partial = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, []).slice(1) },
    )
    expect(partial.statusCode).toBe(400)
    expect(await board(people.parent.cookie, people.projectId)).toEqual([])
  })

  it('asks the adult of a child for a step, by the parent code', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const [proposal] = await list(people.child.cookie, people.projectId)
    const body = { steps: choices(proposal!, ['Dessiner le boîtier']) }
    const alone = await decide(
      people.child.cookie,
      people.projectId,
      proposalId,
      body,
    )
    expect(alone.statusCode).toBe(403)
    expect(alone.json()).toEqual({ error: { code: 'ADULT_REQUIRED' } })
    const wrong = await decide(
      people.child.cookie,
      people.projectId,
      proposalId,
      { ...body, parentCode: '000000' },
    )
    expect(wrong.statusCode).toBe(400)
    expect(wrong.json()).toEqual({ error: { code: 'PARENT_CODE_INVALID' } })
    const withAdult = await decide(
      people.child.cookie,
      people.projectId,
      proposalId,
      { ...body, parentCode },
    )
    expect(withAdult.statusCode).toBe(200)
    expect(withAdult.json().created).toHaveLength(1)
  })

  it('lets a child refuse its own proposal alone: nothing is created', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const [proposal] = await list(people.child.cookie, people.projectId)
    const refused = await decide(
      people.child.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, []) },
    )
    expect(refused.statusCode).toBe(200)
    expect(await board(people.parent.cookie, people.projectId)).toEqual([])
  })

  it('asks the adult for a step « Je fais seul » without a lesson', async () => {
    const people = await family({ selfApply: true })
    const proposalId = await propose(people)
    const [proposal] = await list(people.child.cookie, people.projectId)
    // Without a lesson done, every step asks for the adult.
    expect(proposal!.steps.map(({ adultRequired }) => adultRequired)).toEqual([
      true,
      true,
      true,
    ])
    const solo = await decide(
      people.child.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, ['Dessiner le boîtier']) },
    )
    expect(solo.statusCode).toBe(403)
    expect(solo.json()).toEqual({ error: { code: 'ADULT_REQUIRED' } })
  })

  it('asks the adult when the child writes the tasks with its adult only', async () => {
    const people = await family({ selfApply: true })
    await completeLesson(people.child.id)
    const proposalId = await propose(people, [
      { title: 'Relire la leçon en entier', lesson },
    ])
    // No route grants it so yet: the actor is read with the mode changed.
    const own = await actorOf(people.child.username)
    const actor = {
      ...own,
      grants: new Map([
        ...own.grants,
        ['projects.tasks.write', 'WITH_ADULT' as const],
      ]),
    }
    const [proposal] = await plans().list(actor, people.projectId, 'fr')
    expect(proposal!.steps[0]).toMatchObject({
      mode: 'SOLO',
      adultRequired: true,
      lesson: { completed: true },
    })
    const body = { steps: choices(proposal!, ['Relire la leçon en entier']) }
    const confirmAdult = vi.fn(async () => ({ confirmedBy: people.parent.id }))
    expect(
      await plans().decide(actor, people.projectId, proposalId, body, {
        locale: 'fr',
        confirmAdult,
      }),
    ).toMatchObject({ code: 'ADULT_REQUIRED' })
    const decided = await plans().decide(
      actor,
      people.projectId,
      proposalId,
      { ...body, parentCode },
      { locale: 'fr', confirmAdult },
    )
    expect(decided).toMatchObject({ created: [{ mode: 'SOLO' }] })
    expect(confirmAdult).toHaveBeenCalledWith(parentCode)
  })

  it('asks the adult for a step whose lesson the child did not finish', async () => {
    const people = await family({ selfApply: true })
    const proposalId = await propose(people, [
      { title: 'Relire la leçon en entier', lesson },
    ])
    const [proposal] = await list(people.child.cookie, people.projectId)
    expect(proposal!.steps[0]).toMatchObject({
      mode: 'SOLO',
      adultRequired: true,
      lesson: { completed: false },
    })
    // Once the lesson is done, the child adds it alone.
    await completeLesson(people.child.id)
    const [done] = await list(people.child.cookie, people.projectId)
    expect(done!.steps[0]).toMatchObject({
      adultRequired: false,
      lesson: { completed: true },
    })
    const added = await decide(
      people.child.cookie,
      people.projectId,
      proposalId,
      { steps: choices(done!, ['Relire la leçon en entier']) },
    )
    expect(added.statusCode).toBe(200)
    expect(
      (await board(people.child.cookie, people.projectId))[0]!.lesson,
    ).toMatchObject({ completed: true })
  })

  it('drops the proposals of a child whose plans were closed', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const [proposal] = await list(people.parent.cookie, people.projectId)
    await reconfirm(people.parent.cookie)
    await grant(people.parent.cookie, people.child.id, people.credentialId, {
      mode: 'AUTONOMOUS',
      tier: 2,
    })
    expect(await list(people.parent.cookie, people.projectId)).toEqual([])
    // Cancelled with the right: a new grant brings nothing back.
    expect(
      await harness.database.plans.find(proposalId, people.projectId),
    ).toMatchObject({ status: 'CANCELLED' })
    await reconfirm(people.parent.cookie)
    await grant(people.parent.cookie, people.child.id, people.credentialId, {
      mode: 'AUTONOMOUS',
      tier: 2,
      plan: { selfApply: false },
    })
    expect(await list(people.parent.cookie, people.projectId)).toEqual([])
    const closed = await decide(
      people.parent.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, ['Dessiner le boîtier']) },
    )
    expect(closed.statusCode).toBe(409)
    expect(closed.json()).toEqual({ error: { code: 'PROPOSAL_CLOSED' } })
  })

  it('cancels the proposals of a child that loses a prerequisite', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const changed = await harness.send(
      'PATCH',
      `/children/${people.child.id}/privileges`,
      { cookie: people.parent.cookie, payload: { revoke: ['projects.read'] } },
    )
    expect(changed.statusCode).toBe(200)
    expect(
      await harness.database.plans.find(proposalId, people.projectId),
    ).toMatchObject({ status: 'CANCELLED' })
  })

  it('refuses the decision to a child without the right to write the tasks', async () => {
    const people = await family({ selfApply: true })
    const proposalId = await propose(people)
    const [proposal] = await list(people.child.cookie, people.projectId)
    await harness.send('PATCH', `/children/${people.child.id}/privileges`, {
      cookie: people.parent.cookie,
      payload: { revoke: ['projects.tasks.write'] },
    })
    const refused = await decide(
      people.child.cookie,
      people.projectId,
      proposalId,
      { steps: choices(proposal!, ['Dessiner le boîtier']), parentCode },
    )
    expect(refused.statusCode).toBe(403)
    expect(refused.json()).toEqual({
      error: {
        code: 'PRIVILEGE_REQUIRED',
        params: { privilege: 'projects.tasks.write' },
      },
    })
  })

  it('hides a proposal from another family, and an adult’s from a child', async () => {
    const people = await family()
    const proposalId = await propose(people)
    const [proposal] = await list(people.parent.cookie, people.projectId)
    const others = await family()
    const body = { steps: choices(proposal!, []) }
    expect(
      (await decide(others.parent.cookie, people.projectId, proposalId, body))
        .statusCode,
    ).toBe(404)
    expect(
      (await decide(people.parent.cookie, people.projectId, randomUUID(), body))
        .statusCode,
    ).toBe(404)
    expect(
      (await decide(people.parent.cookie, people.projectId, proposalId, body))
        .statusCode,
    ).toBe(200)
    // An adult's proposal: the adults see it, the child does not.
    const adult = await adultOf(people)
    const proposed = await plans().propose(
      adult,
      { projectId: people.projectId, steps: steps.slice(0, 2) },
      { conversationId: null, locale: 'fr' },
    )
    expect(proposed).toMatchObject({ ok: true })
    expect(await list(people.child.cookie, people.projectId)).toEqual([])
    const [shown] = await list(others.parent.cookie, people.projectId)
    // The adult is there: no step asks for the parent code.
    expect(shown!.steps.map(({ adultRequired }) => adultRequired)).toEqual([
      false,
      false,
    ])
    const accepted = await decide(
      others.parent.cookie,
      people.projectId,
      shown!.id,
      {
        steps: choices(shown!, [
          'Dessiner le boîtier',
          'Souder les fils de la LED',
        ]),
      },
    )
    expect(accepted.statusCode).toBe(200)
    // The next plan follows the steps of the board.
    await plans().propose(
      adult,
      { projectId: people.projectId, steps: [{ title: 'Décorer' }] },
      { conversationId: null, locale: 'fr' },
    )
    const [next] = await list(people.parent.cookie, people.projectId)
    expect(next!.steps[0]!.position).toBe(2)
  })
})

describe('the grant of the plans', () => {
  it('opens them over tier 2 only, « Je fais seul » from 9 years', async () => {
    const people = await family()
    const child = (
      await harness.send('GET', '/children', { cookie: people.parent.cookie })
    )
      .json<{ id: string; assistant: { plan: unknown } }[]>()
      .find(({ id }) => id === people.child.id)
    expect(child!.assistant.plan).toEqual({ selfApply: false })
    await reconfirm(people.parent.cookie)
    const tier1 = await grant(
      people.parent.cookie,
      people.child.id,
      people.credentialId,
      { tier: 1, plan: { selfApply: false } },
    )
    expect(tier1.statusCode).toBe(400)
    const young = await family({ age: 7 })
    await reconfirm(young.parent.cookie)
    const alone = await grant(
      young.parent.cookie,
      young.child.id,
      young.credentialId,
      { tier: 2, plan: { selfApply: true } },
    )
    expect(alone.statusCode).toBe(409)
    expect(alone.json()).toEqual({ error: { code: 'AUTONOMY_AGE' } })
  })

  it('computes the mode of a task written by a person too', async () => {
    const people = await family()
    const created = await harness.send(
      'POST',
      `/projects/${people.projectId}/tasks`,
      {
        cookie: people.parent.cookie,
        payload: { title: 'Percer le couvercle', assigneeId: null },
      },
    )
    expect(created.json()).toMatchObject({ mode: 'WITH_ADULT', lesson: null })
    const solo = await harness.send(
      'POST',
      `/projects/${people.projectId}/tasks`,
      {
        cookie: people.parent.cookie,
        payload: { title: 'Dessiner le couvercle', assigneeId: null },
      },
    )
    expect(solo.json()).toMatchObject({ mode: 'SOLO', hazard: null })
    // An adult notes its own risky task: with the adult, its hazard told.
    const own = await harness.send(
      'POST',
      `/projects/${people.projectId}/tasks`,
      {
        cookie: people.parent.cookie,
        payload: {
          title: 'Changer la prise murale du garage',
          assigneeId: null,
        },
      },
    )
    expect(own.statusCode).toBe(201)
    expect(own.json()).toMatchObject({
      mode: 'WITH_ADULT',
      hazard: 'mains-voltage',
    })
    // A child never writes one.
    const child = await harness.send(
      'POST',
      `/projects/${people.projectId}/tasks`,
      {
        cookie: people.child.cookie,
        payload: { title: 'Brancher sur la prise', assigneeId: null },
      },
    )
    expect(child.statusCode).toBe(409)
    expect(child.json()).toEqual({
      error: { code: 'HAZARD_REFUSED', params: { hazard: 'mains-voltage' } },
    })
    // Nor does an adult give one to a child, at its creation or after.
    const given = await harness.send(
      'POST',
      `/projects/${people.projectId}/tasks`,
      {
        cookie: people.parent.cookie,
        payload: {
          title: 'Changer la prise murale',
          assigneeId: people.child.id,
        },
      },
    )
    expect(given.statusCode).toBe(409)
    const moved = await harness.send(
      'PATCH',
      `/projects/${people.projectId}/tasks/${own.json<{ id: string }>().id}`,
      {
        cookie: people.parent.cookie,
        payload: { status: 'TODO', version: 1, assigneeId: people.child.id },
      },
    )
    expect(moved.statusCode).toBe(409)
    expect(moved.json()).toEqual({
      error: { code: 'HAZARD_REFUSED', params: { hazard: 'mains-voltage' } },
    })
    // To its adult, it still goes.
    const kept = await harness.send(
      'PATCH',
      `/projects/${people.projectId}/tasks/${own.json<{ id: string }>().id}`,
      {
        cookie: people.parent.cookie,
        payload: {
          status: 'IN_PROGRESS',
          version: 1,
          assigneeId: people.parent.id,
        },
      },
    )
    expect(kept.statusCode).toBe(200)
  })

  it('gives every task of a child under 9 to its adult', async () => {
    const people = await family({ age: 7 })
    const assigned = await harness.send(
      'POST',
      `/projects/${people.projectId}/tasks`,
      {
        cookie: people.parent.cookie,
        payload: {
          title: 'Dessiner le couvercle',
          assigneeId: people.child.id,
        },
      },
    )
    expect(assigned.json()).toMatchObject({ mode: 'WITH_ADULT' })
    // A task stored SOLO reads WITH_ADULT for the young child.
    await harness.send('POST', `/projects/${people.projectId}/tasks`, {
      cookie: people.parent.cookie,
      payload: { title: 'Choisir la couleur', assigneeId: null },
    })
    const tasks = await board(people.child.cookie, people.projectId)
    expect(tasks.map(({ mode }) => mode)).toEqual(['WITH_ADULT', 'WITH_ADULT'])
    const adultView = await board(people.parent.cookie, people.projectId)
    expect(adultView.map(({ mode }) => mode)).toEqual(['WITH_ADULT', 'SOLO'])
  })
})
