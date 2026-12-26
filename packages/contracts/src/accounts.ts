import { z } from 'zod'

/**
 * Privileges of a child account (ADR 0003, amendment of 25/12/2026). The
 * list is closed and versioned: a new code comes with an amendment. The
 * migration of the accounts copies the workshop codes in its SQL.
 */
export const workshopPrivilegeCodes = [
  'courses.read',
  'progress.write',
  'projects.read',
  'projects.write',
  'projects.tasks.write',
  'inventory.read',
  'inventory.write',
  'materials.write',
  'materials.consume',
  'library.read',
  'library.upload',
  'skills.read',
  'profile.photo',
] as const

/** Codes of the assistant (ADR 0006): shown, but closed until it exists. */
export const assistantPrivilegeCodes = [
  'ai.chat',
  'ai.lessons.read',
  'ai.inventory.read',
  'ai.projects.read',
  'ai.electronics.check',
  'ai.plan.propose',
  'ai.bom.propose',
  'ai.stl',
  'ai.print.prepare',
] as const

export const privilegeCodes = [
  ...workshopPrivilegeCodes,
  ...assistantPrivilegeCodes,
] as const

export const privilegeCodeSchema = z.enum(privilegeCodes)
export const workshopPrivilegeCodeSchema = z.enum(workshopPrivilegeCodes)
export type PrivilegeCode = z.infer<typeof privilegeCodeSchema>
export type WorkshopPrivilegeCode = z.infer<typeof workshopPrivilegeCodeSchema>

export const privilegeModeSchema = z.enum(['WITH_ADULT', 'AUTONOMOUS'])
export type PrivilegeMode = z.infer<typeof privilegeModeSchema>

/**
 * Codes a code needs to be useful: a write implies its read, and the bill
 * of materials reads the projects and the stock. A grant needs them held
 * (or granted with it); revoking one revokes the codes that need it.
 */
export const privilegeRequirements: Partial<
  Record<WorkshopPrivilegeCode, readonly WorkshopPrivilegeCode[]>
> = {
  'progress.write': ['courses.read'],
  'projects.write': ['projects.read'],
  'projects.tasks.write': ['projects.read'],
  'inventory.write': ['inventory.read'],
  'materials.write': ['projects.read', 'inventory.read'],
  'materials.consume': ['materials.write'],
  'library.upload': ['library.read'],
}

/**
 * One switch per workshop feature in the parent's screen (D2A). The switch
 * grants `codes`; `extra` codes default to WITH_ADULT, a mode that comes in
 * T5: until then they stay closed, and the parent may open them in
 * AUTONOMOUS one by one.
 */
export const workshopFeatures = [
  { id: 'courses', codes: ['courses.read', 'progress.write'], extra: [] },
  {
    id: 'projects',
    codes: ['projects.read', 'projects.write', 'projects.tasks.write'],
    extra: [],
  },
  { id: 'inventory', codes: ['inventory.read'], extra: ['inventory.write'] },
  {
    id: 'materials',
    codes: ['materials.write'],
    extra: ['materials.consume'],
  },
  { id: 'library', codes: ['library.read', 'library.upload'], extra: [] },
  { id: 'progress', codes: ['skills.read', 'profile.photo'], extra: [] },
] as const satisfies readonly {
  id: string
  codes: readonly WorkshopPrivilegeCode[]
  extra: readonly WorkshopPrivilegeCode[]
}[]

export type WorkshopFeature = (typeof workshopFeatures)[number]

/** The five tiers of the assistant (ADR 0006), inactive until it exists. */
export const assistantTiers = [
  { tier: 1, codes: ['ai.chat'] },
  {
    tier: 2,
    codes: ['ai.lessons.read', 'ai.inventory.read', 'ai.projects.read'],
  },
  { tier: 3, codes: ['ai.electronics.check'] },
  { tier: 4, codes: ['ai.plan.propose', 'ai.bom.propose'] },
  { tier: 5, codes: ['ai.stl', 'ai.print.prepare'] },
] as const

export type AssistantPrivilegeCode = (typeof assistantPrivilegeCodes)[number]

/**
 * Codes an assistant code needs besides itself (ADR 0006, « code
 * sous-jacent exigé »): `ai.chat`, which carries the mode, and the
 * workshop code of the route the tool stands for.
 */
export const assistantRequirements: Record<
  AssistantPrivilegeCode,
  readonly PrivilegeCode[]
> = {
  'ai.chat': [],
  'ai.lessons.read': ['ai.chat', 'courses.read'],
  'ai.inventory.read': ['ai.chat', 'inventory.read'],
  'ai.projects.read': ['ai.chat', 'projects.read'],
  // The check of a diagram (T9) reads the inventory for « il manque ».
  'ai.electronics.check': ['ai.chat', 'inventory.read'],
  // Tier 4 sits above tier 2 (ADR 0006, D2A): the plan reads the project.
  'ai.plan.propose': ['ai.chat', 'projects.read', 'ai.projects.read'],
  'ai.bom.propose': ['ai.chat', 'projects.read', 'inventory.read'],
  'ai.stl': ['ai.chat', 'library.upload'],
  'ai.print.prepare': ['ai.chat', 'library.read'],
}

/**
 * Codes of the assistant open to an approved adult (ADR 0006): the
 * conversation (T3), the read tools (T4), the plans (T6), the templates
 * (T7), the print slip (T8) and the check of a diagram (T9), the last
 * three with the tools of tier 5. The bill of materials comes with its
 * slice.
 */
export const adultAssistantCodes = [
  'ai.chat',
  'ai.lessons.read',
  'ai.inventory.read',
  'ai.projects.read',
  'ai.plan.propose',
  'ai.stl',
  'ai.print.prepare',
  'ai.electronics.check',
] as const satisfies readonly AssistantPrivilegeCode[]

/**
 * Codes of the assistant a parent may open to a child: the conversation
 * (tier 1) and the reads (tier 2) of T5, the plans of tier 4 (T6), and the
 * tools of tier 5 (`gatedAssistantTools`): the templates (T7, `ai.stl`), the
 * print slip (T8, `ai.print.prepare`) and the check of a diagram (T9,
 * `ai.electronics.check`). The bill of materials of tier 4 stays closed
 * to everyone until its slice.
 */
export const childAssistantCodes = [
  'ai.chat',
  'ai.lessons.read',
  'ai.inventory.read',
  'ai.projects.read',
  'ai.plan.propose',
  'ai.stl',
  'ai.print.prepare',
  'ai.electronics.check',
] as const satisfies readonly AssistantPrivilegeCode[]

/** The reads of tier 2, each opened only with its workshop code. */
export const childReadCodes = [
  'ai.lessons.read',
  'ai.inventory.read',
  'ai.projects.read',
] as const satisfies readonly AssistantPrivilegeCode[]

/** The workshop code an assistant code needs, as `assistantRequirements` names it. */
const workshopNeed = (code: AssistantPrivilegeCode): WorkshopPrivilegeCode =>
  assistantRequirements[code].find((need): need is WorkshopPrivilegeCode =>
    (workshopPrivilegeCodes as readonly string[]).includes(need),
  )!

/**
 * The tools a parent opens one by one to a child, over tier 2 (ADR 0006,
 * tier 5): each code, the workshop code the child must hold, read from
 * `assistantRequirements`, and the refusal of a grant without it. The
 * check of a diagram (T9) sits here too, though the table of D2A names it
 * tier 3 (a conflict left to Aurélien): it opens like them, over tier 2,
 * with the read of the inventory its « il manque » compares to.
 */
export const gatedAssistantTools = {
  stl: {
    code: 'ai.stl',
    needs: workshopNeed('ai.stl'),
    error: 'UPLOAD_REQUIRED',
  },
  print: {
    code: 'ai.print.prepare',
    needs: workshopNeed('ai.print.prepare'),
    error: 'LIBRARY_REQUIRED',
  },
  circuit: {
    code: 'ai.electronics.check',
    needs: workshopNeed('ai.electronics.check'),
    error: 'INVENTORY_REQUIRED',
  },
} as const satisfies Record<
  string,
  {
    code: AssistantPrivilegeCode
    needs: WorkshopPrivilegeCode
    error: string
  }
>
export type GatedAssistantTool = keyof typeof gatedAssistantTools
export const gatedAssistantKeys = Object.keys(
  gatedAssistantTools,
) as GatedAssistantTool[]

/** One flag per tool of tier 5: absent or false, closed. */
const gatedFlags = Object.fromEntries(
  gatedAssistantKeys.map((key) => [key, z.boolean().optional()]),
) as { [Key in GatedAssistantTool]: z.ZodOptional<z.ZodBoolean> }

/** Tiers a parent may choose for a child: the conversation, or the reads too. */
export const childAssistantTierSchema = z.union([z.literal(1), z.literal(2)])

/**
 * The plans of tier 4 opened to a child (ADR 0006, T6), in the `config`
 * of `ai.plan.propose`: `selfApply` lets the child add alone the steps
 * « Je fais seul » of a plan, from 9 years (A3); every other step waits
 * for its adult.
 */
export const assistantPlanSchema = z.object({ selfApply: z.boolean() }).strict()
export type AssistantPlan = z.infer<typeof assistantPlanSchema>

/**
 * The parent opens the assistant to a child (ADR 0006, T5): one of its own
 * keys, the mode (WITH_ADULT by default), the tier, and its consent to the
 * version of the notice it read.
 */
export const assistantGrantSchema = z
  .object({
    credentialId: z.uuid(),
    mode: privilegeModeSchema,
    tier: childAssistantTierSchema,
    /** The plans of tier 4 (T6), over tier 2 only; absent or null: closed. */
    plan: assistantPlanSchema.nullable().optional(),
    /**
     * The tools of tier 5 (`gatedAssistantTools`): the templates (T7) and the
     * print slip (T8), over tier 2 only and with their workshop code.
     */
    ...gatedFlags,
    noticeVersion: z.string().min(1).max(64),
    consent: z.literal(true),
  })
  .strict()
  .refine((grant) => !grant.plan || grant.tier === 2, {
    message: 'The plans sit above tier 2',
    path: ['plan'],
  })
  .superRefine((grant, context) => {
    for (const key of gatedAssistantKeys)
      if (grant[key] && grant.tier !== 2)
        context.addIssue({
          code: 'custom',
          message: 'Tier 5 sits above tier 2',
          path: [key],
        })
  })
export type AssistantGrantInput = z.input<typeof assistantGrantSchema>

/** The child's own agreement to the notice, on its own account. */
export const assistantAssentSchema = z
  .object({ noticeVersion: z.string().min(1).max(64) })
  .strict()

/** The assistant of a child, as its guardians see it. */
export const childAssistantSchema = z.object({
  mode: privilegeModeSchema,
  tier: childAssistantTierSchema,
  /** The reads of tier 2 held, each with its workshop code. */
  reads: z.array(privilegeCodeSchema),
  /** The plans of tier 4 (T6), or null; absent before T6. */
  plan: assistantPlanSchema.nullable().optional(),
  /** The tools of tier 5 open (T7, T8); each absent before its slice. */
  ...gatedFlags,
  /** Display name of the parent whose key serves the child. */
  grantedBy: z.string().nullable(),
  /** The key is the viewer's own: only then is it named. */
  mine: z.boolean(),
  credentialId: z.uuid().nullable(),
  noticeVersion: z.string().nullable(),
  /** The notice agreed to is the current one. */
  noticeCurrent: z.boolean(),
  consentAt: z.iso.datetime().nullable(),
  childAssentAt: z.iso.datetime().nullable(),
})
export type ChildAssistant = z.infer<typeof childAssistantSchema>

/** The child's own assistant, in its profile: granted, and agreed to. */
export const ownAssistantSchema = z.object({
  mode: privilegeModeSchema,
  /** The child agreed to the current notice; until then, no conversation. */
  assented: z.boolean(),
  noticeVersion: z.string(),
})
export type OwnAssistant = z.infer<typeof ownAssistantSchema>

/** The longest parent code a field or the API takes, in characters. */
export const maxParentCodeInput = 12
/**
 * A parent code as typed on the child's device: of any shape up to the
 * longest code, so that a code of the wrong shape counts as a wrong one.
 */
export const parentCodeAttemptSchema = z.string().min(1).max(maxParentCodeInput)

/**
 * The parent code (ADR 0003, « Présence de l’adulte »): 6 to 12 digits,
 * typed by the adult on the child's device to open a session of the
 * assistant in WITH_ADULT mode. A ritual, not a lock; only its hash is kept.
 */
export const parentCodeSchema = z
  .string()
  .max(maxParentCodeInput)
  .regex(/^\d{6,12}$/)
export const parentCodeInputSchema = z
  .object({ code: parentCodeSchema })
  .strict()
export const parentCodeStateSchema = z.object({
  set: z.boolean(),
  setAt: z.iso.datetime().nullable(),
})
export type ParentCodeState = z.infer<typeof parentCodeStateSchema>
/** Parent codes a child's device may try in 15 minutes. */
export const parentCodeAttempts = 5

/** Codes a feature switch shows as granted: all of its `codes`. */
export function featureEnabled(
  feature: WorkshopFeature,
  held: ReadonlySet<string>,
) {
  return feature.codes.every((code) => held.has(code))
}

/** Requirements of a feature that another feature must grant first. */
export function featureRequirements(feature: WorkshopFeature) {
  const own = new Set<string>(feature.codes)
  return [
    ...new Set(
      feature.codes.flatMap((code) =>
        (privilegeRequirements[code] ?? []).filter(
          (needed) => !own.has(needed),
        ),
      ),
    ),
  ]
}

const knownCodes = new Set<string>(privilegeCodes)
const assistantCodes = new Set<string>(assistantPrivilegeCodes)

/** A stored or received code is one of the closed list. */
export const isPrivilegeCode = (code: string): code is PrivilegeCode =>
  knownCodes.has(code)

/** A code of the assistant, closed until it exists (ADR 0006). */
export const isAssistantCode = (code: string): code is AssistantPrivilegeCode =>
  assistantCodes.has(code)

/** The feature whose main switch holds `code`. */
export const featureOf = (code: string) =>
  workshopFeatures.find((feature) =>
    (feature.codes as readonly string[]).includes(code),
  )

/** What the parent's switch of a feature shows and allows. */
export function featureState(
  feature: WorkshopFeature,
  held: ReadonlySet<string>,
  blocks: ReadonlyMap<string, { mine: boolean }>,
) {
  const enabled = featureEnabled(feature, held)
  const missing = featureRequirements(feature).filter((code) => !held.has(code))
  /** Blocked by the other guardian: only they can grant it again. */
  const blockedByOther = (code: string) => blocks.get(code)?.mine === false
  return {
    enabled,
    /** Features to open first, one entry each. */
    missingFeatures: [
      ...new Set(missing.flatMap((code) => featureOf(code)?.id ?? [])),
    ],
    /** The main switch may be turned on. */
    canEnable: missing.length === 0 && !feature.codes.some(blockedByOther),
    extras: feature.extra.map((code) => ({
      code,
      held: held.has(code),
      canEnable: enabled && !blockedByOther(code),
    })),
  }
}

/**
 * Changes of a switch: turned on, it grants the codes not held yet in
 * AUTONOMOUS mode (WITH_ADULT comes in T5); turned off, it revokes the
 * codes held.
 */
export function featureChanges(
  codes: readonly PrivilegeCode[],
  on: boolean,
  held: ReadonlySet<string>,
): PrivilegeChanges {
  return on
    ? {
        grant: codes
          .filter((code) => !held.has(code))
          .map((code) => ({ code, mode: 'AUTONOMOUS' as const })),
      }
    : { revoke: codes.filter((code) => held.has(code)) }
}

/** An adult signs in by email, a child by its identifier. */
export const signInIdentifier = (identifier: string) =>
  identifier.includes('@') ? { email: identifier } : { username: identifier }

/** Account pages of a profile, outside the destinations of the nav. */
export const accountPages = ({
  role,
  operator,
}: {
  role: 'PARENT' | 'CHILD'
  operator: boolean
}) =>
  role === 'CHILD'
    ? (['transparency'] as const)
    : operator
      ? (['family', 'approvals'] as const)
      : (['family'] as const)

export type AccountPage = ReturnType<typeof accountPages>[number]

export const accountStatusSchema = z.enum([
  'PENDING_APPROVAL',
  'PENDING_CLAIM',
  'ACTIVE',
])
export type AccountStatus = z.infer<typeof accountStatusSchema>

/** Invitation codes: 8 characters without 0/O, 1/I/L, nor U/V. */
export const invitationAlphabet = 'ABCDEFGHJKMNPQRSTWXYZ23456789'
export const invitationLength = 8
/**
 * An invitation lasts 7 days. A wrong code ends none: 29^8 codes and the
 * attempt limits by adult and by address bound the guessing (ADR 0003).
 */
export const invitationDays = 7

/**
 * Code typed by an adult, in capitals without spaces nor dashes; null when
 * it cannot be an invitation code.
 */
export function normalizeInvitationCode(text: string) {
  const code = text.toUpperCase().replace(/[\s-]/g, '')
  return code.length === invitationLength &&
    [...code].every((char) => invitationAlphabet.includes(char))
    ? code
    : null
}

/** Code shown in two groups of four: ABCD-EFGH. */
export const formatInvitationCode = (code: string) =>
  `${code.slice(0, 4)}-${code.slice(4)}`

export const invitationSchema = z.object({
  code: z.string().regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/),
  expiresAt: z.iso.datetime(),
})
export type Invitation = z.infer<typeof invitationSchema>

export const claimSchema = z
  .object({ code: z.string().trim().min(1).max(32) })
  .strict()

/** Reconfirmation of the adult's password, valid 10 minutes. */
export const reconfirmationMinutes = 10
export const reconfirmationSchema = z.object({ until: z.iso.datetime() })

export const privilegeGrantSchema = z.object({
  code: privilegeCodeSchema,
  mode: privilegeModeSchema,
  grantedAt: z.iso.datetime(),
  grantedBy: z.string().nullable(),
})

/** A code revoked by a guardian: the other one cannot grant it again. */
export const privilegeBlockSchema = z.object({
  code: privilegeCodeSchema,
  by: z.string(),
  /** The block is the caller's: granting again or lifting it is theirs. */
  mine: z.boolean(),
})

export const guardianSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
})

/** A child as its guardians see it; the birth month itself never leaves. */
export const childSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  username: z.string(),
  age: z.number().int().min(0).nullable(),
  /**
   * The assistant may open without an adult (T5, A3): 9 years counted from
   * the month after the birth month, by the API's rule.
   */
  autonomyAllowed: z.boolean(),
  guardians: z.array(guardianSchema),
  privileges: z.array(privilegeGrantSchema),
  blocks: z.array(privilegeBlockSchema),
  /** The assistant opened to the child (T5), or null. */
  assistant: childAssistantSchema.nullable().optional(),
})
export const childrenSchema = z.array(childSchema)
export type Child = z.infer<typeof childSchema>
export type PrivilegeGrant = z.infer<typeof privilegeGrantSchema>

/** What a claimed child sees of what its guardians see (and set). */
export const oversightSchema = z.object({
  guardians: z.array(guardianSchema.omit({ id: true })),
  privileges: z.array(privilegeGrantSchema),
})
export type Oversight = z.infer<typeof oversightSchema>

export const maxPrivilegeChanges = privilegeCodes.length

/** Grants and revocations of one save, applied together. */
export const privilegeChangesSchema = z
  .object({
    grant: z
      .array(
        z
          .object({ code: privilegeCodeSchema, mode: privilegeModeSchema })
          .strict(),
      )
      .max(maxPrivilegeChanges)
      .default([]),
    revoke: z.array(privilegeCodeSchema).max(maxPrivilegeChanges).default([]),
  })
  .strict()
export type PrivilegeChanges = z.input<typeof privilegeChangesSchema>

export const privilegeEventTypeSchema = z.enum([
  'REQUESTED',
  'GRANTED',
  'CHANGED',
  'REVOKED',
  'EXPIRED',
  'USED_DENIED',
])

/** An entry of the journal, alike for the child and its guardians. */
export const journalEntrySchema = z.object({
  id: z.uuid(),
  type: privilegeEventTypeSchema,
  code: privilegeCodeSchema,
  mode: privilegeModeSchema.nullable(),
  /** Display name of the author; null for the system. */
  actor: z.string().nullable(),
  at: z.iso.datetime(),
})
export const journalSchema = z.object({
  entries: z.array(journalEntrySchema),
  hasMore: z.boolean(),
})
export type JournalEntry = z.infer<typeof journalEntrySchema>
export type Journal = z.infer<typeof journalSchema>

/** An adult waiting for the operator's approval. */
export const pendingAdultSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  email: z.string(),
  createdAt: z.iso.datetime(),
})
export const pendingAdultsSchema = z.array(pendingAdultSchema)
export type PendingAdult = z.infer<typeof pendingAdultSchema>

/** Ages of a child account at sign-up, and of a corrected birth month. */
export const childAgeRange = { min: 3, max: 17 } as const

/**
 * Age from which a child may use the assistant on its own (ADR 0006, T5,
 * A3): before, the mode is always « avec un adulte ».
 */
export const assistantAutonomyAge = 9

export const birthMonthSchema = z
  .object({
    year: z.number().int().min(1900).max(9999),
    month: z.number().int().min(1).max(12),
  })
  .strict()
export type BirthMonthInput = z.infer<typeof birthMonthSchema>
