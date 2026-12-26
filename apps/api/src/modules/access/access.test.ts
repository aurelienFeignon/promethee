import { describe, expect, it } from 'vitest'
import { assistantNoticeVersion } from '@promethee/contracts'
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
    // The 13 workshop codes, the conversation with the assistant, its
    // three read tools, the plans (T6), the templates (T7), the print
    // slip (T8) and the check of a diagram (T9).
    expect(heldPrivileges(adult)).toHaveLength(21)
    expect(heldPrivileges(adult)).toEqual(
      expect.arrayContaining([
        'ai.chat',
        'ai.lessons.read',
        'ai.inventory.read',
        'ai.projects.read',
        'ai.plan.propose',
        'ai.stl',
        'ai.print.prepare',
        'ai.electronics.check',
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

  it('opens the conversation and the read tools to an approved adult', () => {
    const tier2 = [
      'ai.lessons.read',
      'ai.inventory.read',
      'ai.projects.read',
    ] as const
    // Granted without a grantor, a key nor the accords: nothing.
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
    // The plans of tier 4 open in T6, the templates of tier 5 in T7, the
    // print slip in T8 and the check of a diagram in T9; the bill of
    // materials stays closed until its slice.
    expect(can(adult, 'ai.plan.propose')).toBe(true)
    expect(can(adult, 'ai.stl')).toBe(true)
    expect(can(adult, 'ai.print.prepare')).toBe(true)
    expect(can(adult, 'ai.electronics.check')).toBe(true)
    expect(can(adult, 'ai.bom.propose')).toBe(false)
    const pending = toActor(
      record({ role: 'PARENT', status: 'PENDING_APPROVAL' }),
    )
    for (const code of ['ai.chat', ...tier2] as const)
      expect(can(pending, code)).toBe(false)
  })
})

describe('can, for the assistant of a child (ADR 0006, T5)', () => {
  const key = '6d0f4bb4-7a37-4c55-9b4e-7c6a3f0d7f11'
  /** `ai.chat` granted by `parent` with its key and both accords. */
  const chat = (
    overrides: Partial<ActorRecord['privileges'][number]> = {},
  ): ActorRecord['privileges'][number] => ({
    code: 'ai.chat',
    mode: 'AUTONOMOUS',
    grantedById: 'parent',
    config: { credentialId: key },
    noticeVersion: assistantNoticeVersion,
    consentAt: new Date(),
    childAssentAt: new Date(),
    ...overrides,
  })
  const read = (
    code: string,
    mode: 'AUTONOMOUS' | 'WITH_ADULT' = 'AUTONOMOUS',
  ) => ({
    code,
    mode,
    grantedById: 'parent',
  })
  const workshop = ['courses.read', 'inventory.read', 'projects.read'].map(
    (code) => ({ code, mode: 'AUTONOMOUS' as const }),
  )
  /** A child of 10: old enough for the mode AUTONOMOUS (A3). */
  const tenYearsAgo = new Date().getUTCFullYear() - 10
  const childWith = (...privileges: ActorRecord['privileges']) =>
    toActor(record({ privileges, birthYear: tenYearsAgo, birthMonth: 1 }))

  it('never opens a code of the assistant alone before 9 (A3)', () => {
    const young = (birthYear: number | null) =>
      toActor(
        record({
          privileges: [chat(), ...workshop, read('ai.lessons.read')],
          birthYear,
          birthMonth: birthYear === null ? null : 1,
        }),
      )
    const eight = young(new Date().getUTCFullYear() - 8)
    // Stored AUTONOMOUS, read WITH_ADULT: the session's code is needed.
    expect(can(eight, 'ai.chat')).toBe(false)
    expect(can(eight, 'ai.chat', { adultPresent: true })).toBe(true)
    expect(can(eight, 'ai.lessons.read')).toBe(false)
    // The workshop codes keep their own mode.
    expect(can(eight, 'courses.read')).toBe(true)
    // Unknown birth: never alone.
    expect(can(young(null), 'ai.chat')).toBe(false)
    expect(can(young(tenYearsAgo), 'ai.chat')).toBe(true)
  })

  it('opens ai.chat with the grant of a linked parent, its key and both accords', () => {
    const child = childWith(chat())
    expect(can(child, 'ai.chat')).toBe(true)
    expect(child.assistant).toEqual({
      credentialId: key,
      grantedById: 'parent',
      mode: 'AUTONOMOUS',
      noticeVersion: assistantNoticeVersion,
      consented: true,
      assented: true,
    })
    expect(heldPrivileges(child)).toEqual(['ai.chat'])
  })

  it.each([
    ['granted by an adult no longer linked', chat({ grantedById: 'other' })],
    ['granted by nobody known', chat({ grantedById: null })],
    ['without a key', chat({ config: null })],
    [
      'with a key that is no identifier',
      chat({ config: { credentialId: 'x' } }),
    ],
    ['without the parent’s consent', chat({ consentAt: null })],
    ['without the child’s agreement', chat({ childAssentAt: null })],
    ['agreed to an older notice', chat({ noticeVersion: 'ai-notice-old' })],
  ])('refuses ai.chat %s', (_case, grant) => {
    expect(can(childWith(grant), 'ai.chat')).toBe(false)
    expect(can(childWith(grant), 'ai.chat', { adultPresent: true })).toBe(false)
  })

  it('asks the parent code of the session in WITH_ADULT mode', () => {
    const child = childWith(chat({ mode: 'WITH_ADULT' }))
    expect(can(child, 'ai.chat')).toBe(false)
    expect(can(child, 'ai.chat', { adultPresent: true })).toBe(true)
    expect(heldPrivileges(child)).not.toContain('ai.chat')
  })

  it('refuses everything to a child without an ACTIVE link, or pending', () => {
    expect(
      can(toActor(record({ guardians: [], privileges: [chat()] })), 'ai.chat'),
    ).toBe(false)
    expect(
      can(
        toActor(record({ status: 'PENDING_CLAIM', privileges: [chat()] })),
        'ai.chat',
      ),
    ).toBe(false)
  })

  it('opens a read with ai.chat and its workshop code only', () => {
    const full = childWith(
      chat(),
      ...workshop,
      read('ai.lessons.read'),
      read('ai.inventory.read'),
      read('ai.projects.read'),
    )
    for (const code of [
      'ai.lessons.read',
      'ai.inventory.read',
      'ai.projects.read',
    ] as const)
      expect(can(full, code)).toBe(true)
    // Without the workshop code, the read stays closed.
    const noInventory = childWith(
      chat(),
      ...workshop.filter(({ code }) => code !== 'inventory.read'),
      read('ai.inventory.read'),
    )
    expect(can(noInventory, 'ai.inventory.read')).toBe(false)
    // Without ai.chat in force, no read either.
    const noChat = childWith(
      chat({ childAssentAt: null }),
      ...workshop,
      read('ai.lessons.read'),
    )
    expect(can(noChat, 'ai.lessons.read')).toBe(false)
    // A read granted by an adult no longer linked stays closed.
    const stranger = childWith(chat(), ...workshop, {
      ...read('ai.lessons.read'),
      grantedById: 'other',
    })
    expect(can(stranger, 'ai.lessons.read')).toBe(false)
  })

  it('takes the strictest mode of a read and of its workshop code', () => {
    const child = childWith(
      chat({ mode: 'WITH_ADULT' }),
      ...workshop,
      read('ai.lessons.read', 'WITH_ADULT'),
    )
    expect(can(child, 'ai.lessons.read')).toBe(false)
    expect(can(child, 'ai.lessons.read', { adultPresent: true })).toBe(true)
    const strictWorkshop = childWith(
      chat(),
      { code: 'courses.read', mode: 'WITH_ADULT' },
      read('ai.lessons.read'),
    )
    expect(can(strictWorkshop, 'ai.lessons.read')).toBe(false)
    expect(can(strictWorkshop, 'ai.lessons.read', { adultPresent: true })).toBe(
      true,
    )
  })

  it('keeps tiers 3 to 5 closed to a child, whatever is granted', () => {
    const child = childWith(
      chat(),
      ...workshop,
      { code: 'library.read', mode: 'AUTONOMOUS' },
      { code: 'library.upload', mode: 'AUTONOMOUS' },
      ...['ai.plan.propose', 'ai.bom.propose'].map((code) => read(code)),
    )
    for (const code of [
      'ai.electronics.check',
      'ai.plan.propose',
      'ai.bom.propose',
      'ai.stl',
      'ai.print.prepare',
    ] as const)
      expect(can(child, code, { adultPresent: true })).toBe(false)
  })

  it('opens the check of a diagram of tier 5 with ai.chat and inventory.read (T9)', () => {
    const inventory = { code: 'inventory.read', mode: 'AUTONOMOUS' } as const
    expect(
      can(
        childWith(chat(), inventory, read('ai.electronics.check')),
        'ai.electronics.check',
      ),
    ).toBe(true)
    // Without the right to read the inventory, or without the chat, no check.
    expect(
      can(
        childWith(
          chat(),
          ...workshop.filter(({ code }) => code !== 'inventory.read'),
          read('ai.electronics.check'),
        ),
        'ai.electronics.check',
      ),
    ).toBe(false)
    expect(
      can(
        childWith(inventory, read('ai.electronics.check')),
        'ai.electronics.check',
      ),
    ).toBe(false)
  })

  it('opens the print slip of tier 5 with ai.chat and library.read (T8)', () => {
    const library = { code: 'library.read', mode: 'AUTONOMOUS' } as const
    const child = childWith(
      chat(),
      ...workshop,
      library,
      read('ai.print.prepare'),
    )
    expect(can(child, 'ai.print.prepare')).toBe(true)
    // Without the right to read the library, no slip.
    expect(
      can(
        childWith(chat(), ...workshop, read('ai.print.prepare')),
        'ai.print.prepare',
      ),
    ).toBe(false)
  })

  it('opens the templates of tier 5 with ai.chat and library.upload (T7)', () => {
    const upload = { code: 'library.upload', mode: 'AUTONOMOUS' } as const
    const child = childWith(chat(), ...workshop, upload, read('ai.stl'))
    expect(can(child, 'ai.stl')).toBe(true)
    // Without the right to upload the part, no template.
    expect(can(childWith(chat(), ...workshop, read('ai.stl')), 'ai.stl')).toBe(
      false,
    )
    // With an adult, the strictest mode holds.
    const withAdult = childWith(
      chat(),
      ...workshop,
      upload,
      read('ai.stl', 'WITH_ADULT'),
    )
    expect(can(withAdult, 'ai.stl')).toBe(false)
    expect(can(withAdult, 'ai.stl', { adultPresent: true })).toBe(true)
  })

  it('lets a child holding ai.chat reach the assistant routes, mode aside', () => {
    const rule = { kind: 'assistant' } as const
    expect(authorize(childWith(chat({ mode: 'WITH_ADULT' })), rule)).toEqual({
      allowed: true,
    })
    expect(authorize(childWith(chat({ childAssentAt: null })), rule)).toEqual({
      allowed: false,
      status: 403,
      code: 'PRIVILEGE_REQUIRED',
      privilege: 'ai.chat',
    })
    expect(authorize(toActor(record({ role: 'PARENT' })), rule)).toEqual({
      allowed: true,
    })
    expect(authorize(toActor(record({ role: 'LEARNER' })), rule)).toMatchObject(
      { code: 'FORBIDDEN' },
    )
  })

  it('reads the birth month as year and month, or nothing', () => {
    expect(toActor(record({ birthYear: 2016, birthMonth: 3 })).birth).toEqual({
      year: 2016,
      month: 3,
    })
    expect(toActor(record({ birthYear: 2016, birthMonth: null })).birth).toBe(
      null,
    )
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
