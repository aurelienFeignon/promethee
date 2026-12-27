import { describe, expect, it } from 'vitest'
import {
  projectPath,
  proposalDecision,
  proposalNeedsAdult,
  proposalStaleCodes,
  stopRuleOf,
  toggledSteps,
} from './plan-proposals'
import type { PlanProposal, PlanStep } from './index'

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const step = (n: number, fields: Partial<PlanStep> = {}): PlanStep => ({
  id: uuid(n),
  title: `Étape ${n}`,
  description: null,
  phase: null,
  position: n,
  mode: 'SOLO',
  hazard: null,
  lesson: null,
  adultRequired: false,
  ...fields,
})

const proposal: PlanProposal = {
  id: uuid(1),
  projectId: uuid(2),
  author: 'Léa',
  createdAt: '2026-12-24T10:00:00.000Z',
  steps: [step(10), step(11, { mode: 'WITH_ADULT', adultRequired: true })],
}

const lesson = {
  courseSlug: 'atelier',
  moduleSlug: 'soudure',
  lessonSlug: 'premier-point',
  title: 'Premier point',
  completed: false,
}

describe('card « À valider »', () => {
  it('names the page of a project on the site', () => {
    expect(projectPath('a/b')).toBe('/projects/a%2Fb')
  })

  it('reads the card again after the refusals that tell it changed', () => {
    expect([...proposalStaleCodes]).toEqual([
      'PROPOSAL_CLOSED',
      'HAZARD_REFUSED',
      'CONFLICT',
    ])
  })

  it('asks the adult only for a ticked step that needs it', () => {
    expect(proposalNeedsAdult(proposal, new Set())).toBe(false)
    expect(proposalNeedsAdult(proposal, new Set([uuid(10)]))).toBe(false)
    expect(proposalNeedsAdult(proposal, new Set([uuid(11)]))).toBe(true)
  })

  it('decides every step at once, with the code only when typed', () => {
    expect(proposalDecision(proposal, new Set([uuid(11)]), '')).toEqual({
      steps: [
        { id: uuid(10), accept: false },
        { id: uuid(11), accept: true },
      ],
    })
    expect(proposalDecision(proposal, new Set(), '1234')).toEqual({
      steps: [
        { id: uuid(10), accept: false },
        { id: uuid(11), accept: false },
      ],
      parentCode: '1234',
    })
  })

  it('ticks and unticks a step without changing the set given', () => {
    const none: ReadonlySet<string> = new Set()
    const one = toggledSteps(none, uuid(10), true)
    expect([...one]).toEqual([uuid(10)])
    expect(none.size).toBe(0)
    expect([...toggledSteps(one, uuid(10), false)]).toEqual([])
  })

  it('gives the stop rule of each mode', () => {
    expect(stopRuleOf({ mode: 'SOLO', lesson })).toBe('taskStopRuleSolo')
    expect(stopRuleOf({ mode: 'WITH_ADULT', lesson: null })).toBe(
      'taskStopRule',
    )
    // The lesson tells the rule of a step with the adult.
    expect(stopRuleOf({ mode: 'WITH_ADULT', lesson })).toBeNull()
    // A task of before T6 has no mode.
    expect(stopRuleOf({})).toBeNull()
  })
})
