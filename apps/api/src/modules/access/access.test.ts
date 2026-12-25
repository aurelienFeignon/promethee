import { describe, expect, it } from 'vitest'
import { authorize, can, heldPrivileges, toActor } from './access'
import type { ActorRecord } from './access'

const record = (overrides: Partial<ActorRecord> = {}): ActorRecord => ({
  id: 'child',
  role: 'CHILD',
  status: 'ACTIVE',
  isOperator: false,
  householdId: 'household',
  guardians: [{ guardianId: 'parent' }],
  wards: [],
  privileges: [{ code: 'courses.read', mode: 'AUTONOMOUS' }],
  ...overrides,
})

describe('can', () => {
  it('opens a code to a linked child only with an AUTONOMOUS grant', () => {
    expect(can(toActor(record()), 'courses.read')).toBe(true)
    expect(can(toActor(record()), 'progress.write')).toBe(false)
    expect(can(toActor(record({ guardians: [] })), 'courses.read')).toBe(false)
    expect(
      can(
        toActor(record({ guardians: [{ guardianId: null }] })),
        'courses.read',
      ),
    ).toBe(false)
  })

  it('asks the presence of the adult for a WITH_ADULT grant', () => {
    const actor = toActor(
      record({ privileges: [{ code: 'inventory.write', mode: 'WITH_ADULT' }] }),
    )
    expect(can(actor, 'inventory.write')).toBe(false)
    expect(can(actor, 'inventory.write', { adultPresent: true })).toBe(true)
  })

  it('gives the workshop to an approved adult, and nothing to a pending account', () => {
    const adult = toActor(
      record({ role: 'PARENT', guardians: [], privileges: [] }),
    )
    expect(can(adult, 'materials.consume')).toBe(true)
    // The 13 workshop codes, the conversation with the assistant and its
    // three read tools.
    expect(heldPrivileges(adult)).toHaveLength(17)
    expect(heldPrivileges(adult)).toEqual(
      expect.arrayContaining([
        'ai.chat',
        'ai.lessons.read',
        'ai.inventory.read',
        'ai.projects.read',
      ]),
    )
    expect(
      can(toActor(record({ status: 'PENDING_CLAIM' })), 'courses.read'),
    ).toBe(false)
    // A role left from before the migration holds nothing.
    expect(can(toActor(record({ role: 'LEARNER' })), 'courses.read')).toBe(
      false,
    )
  })

  it('opens the conversation and the read tools to an approved adult only', () => {
    const tier2 = [
      'ai.lessons.read',
      'ai.inventory.read',
      'ai.projects.read',
    ] as const
    // Even granted with every workshop code, a child holds no ai.* before T5.
    const child = toActor(
      record({
        privileges: [
          'ai.chat',
          ...tier2,
          'courses.read',
          'inventory.read',
          'projects.read',
        ].map((code) => ({ code, mode: 'AUTONOMOUS' as const })),
      }),
    )
    expect(can(child, 'courses.read')).toBe(true)
    for (const code of ['ai.chat', ...tier2] as const)
      expect(can(child, code)).toBe(false)
    const adult = toActor(record({ role: 'PARENT' }))
    expect(can(adult, 'ai.chat')).toBe(true)
    for (const code of tier2) expect(can(adult, code)).toBe(true)
    // The tiers above stay closed until their slices.
    for (const code of [
      'ai.electronics.check',
      'ai.plan.propose',
      'ai.bom.propose',
      'ai.stl',
      'ai.print.prepare',
    ] as const)
      expect(can(adult, code)).toBe(false)
    const pending = toActor(
      record({ role: 'PARENT', status: 'PENDING_APPROVAL' }),
    )
    for (const code of ['ai.chat', ...tier2] as const)
      expect(can(pending, code)).toBe(false)
  })
})

describe('authorize', () => {
  const child = toActor(record())
  const operator = toActor(record({ role: 'PARENT', isOperator: true }))
  const adult = toActor(record({ role: 'PARENT' }))

  it('applies each kind of rule', () => {
    expect(authorize(null, { kind: 'public' })).toEqual({ allowed: true })
    expect(authorize(null, { kind: 'session' })).toEqual({
      allowed: false,
      status: 401,
      code: 'UNAUTHENTICATED',
    })
    const pending = toActor(record({ status: 'PENDING_APPROVAL' }))
    expect(authorize(pending, { kind: 'session' })).toEqual({ allowed: true })
    expect(authorize(pending, { kind: 'active' })).toMatchObject({
      code: 'ACCOUNT_PENDING',
    })
    expect(authorize(child, { kind: 'active' })).toEqual({ allowed: true })
    expect(authorize(child, { kind: 'adult' })).toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    })
    expect(authorize(adult, { kind: 'adult' })).toEqual({ allowed: true })
    expect(authorize(adult, { kind: 'operator' })).toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(authorize(operator, { kind: 'operator' })).toEqual({
      allowed: true,
    })
    expect(authorize(child, { kind: 'child' })).toEqual({ allowed: true })
    expect(authorize(adult, { kind: 'child' })).toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('opens a route on a child to its guardians only', () => {
    const guardian = toActor(
      record({ role: 'PARENT', wards: [{ childId: 'child' }] }),
    )
    const rule = { kind: 'guardian', param: 'childId' } as const
    expect(authorize(guardian, rule, { params: { childId: 'child' } })).toEqual(
      { allowed: true },
    )
    // The operator holds no right on a child it is not linked to.
    for (const [actor, params] of [
      [guardian, { childId: 'other' }],
      [guardian, {}],
      [operator, { childId: 'child' }],
      [child, { childId: 'child' }],
    ] as const)
      expect(authorize(actor, rule, { params })).toMatchObject({
        code: 'FORBIDDEN',
      })
    expect(authorize(guardian, rule)).toMatchObject({ code: 'FORBIDDEN' })
  })

  it('names the first code missing', () => {
    expect(
      authorize(child, {
        kind: 'privilege',
        codes: ['courses.read', 'progress.write'],
      }),
    ).toEqual({
      allowed: false,
      status: 403,
      code: 'PRIVILEGE_REQUIRED',
      privilege: 'progress.write',
    })
    expect(
      authorize(child, { kind: 'privilege', codes: ['courses.read'] }),
    ).toEqual({ allowed: true })
  })
})
