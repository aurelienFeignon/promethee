import {
  adultAssistantCodes,
  assistantRequirements,
  isAssistantCode,
  privilegeCodes,
} from '@promethee/contracts'
import type {
  AccountStatus,
  ApiErrorCode,
  PrivilegeCode,
  PrivilegeMode,
} from '@promethee/contracts'

/**
 * Access service of ADR 0003 (amendment of 25/12/2026), independent of
 * Fastify. Every business route declares its rule in `routePrivileges`
 * and the API checks it with `authorize` before the handler runs.
 */

/** An account as `can()` sees it, read again at every request. */
export interface Actor {
  id: string
  /** PARENT or CHILD; a former role left by a failed migration has no right. */
  role: string
  status: AccountStatus
  operator: boolean
  householdId: string | null
  /** Adults linked to the child by an ACTIVE link. */
  guardianIds: readonly string[]
  /** Children linked to the adult by an ACTIVE link. */
  childIds: readonly string[]
  /** Privileges not revoked, by code. */
  grants: ReadonlyMap<string, PrivilegeMode>
}

/** Fields of an account read by the repositories. */
export interface ActorRecord {
  id: string
  role: string
  status: AccountStatus
  isOperator: boolean
  householdId: string | null
  guardians: { guardianId: string | null }[]
  wards: { childId: string }[]
  privileges: { code: string; mode: PrivilegeMode }[]
}

export function toActor(account: ActorRecord): Actor {
  return {
    id: account.id,
    role: account.role,
    status: account.status,
    operator: account.isOperator,
    householdId: account.householdId,
    guardianIds: account.guardians.flatMap(({ guardianId }) =>
      guardianId ? [guardianId] : [],
    ),
    childIds: account.wards.map(({ childId }) => childId),
    grants: new Map(account.privileges.map(({ code, mode }) => [code, mode])),
  }
}

/** Context of the request; the parent code arrives in T5. */
export interface AccessContext {
  /** The parent code was typed in the child's current session. */
  adultPresent?: boolean
  /** Parameters of the route, for a rule naming one of them. */
  params?: Readonly<Record<string, string | undefined>>
}

export const isAdult = (actor: Actor) =>
  actor.role === 'PARENT' && actor.status === 'ACTIVE'

const openToAdults = new Set<string>(adultAssistantCodes)

/**
 * Whether `actor` may use `code` now. A pending account holds nothing. An
 * approved adult holds the workshop, the conversation with the assistant
 * (`ai.chat`, T3) and its read tools (T4), each with the codes it
 * requires (`assistantRequirements`). A child holds a code only with an
 * ACTIVE link and a grant whose mode the session satisfies; no code of
 * the assistant opens to it before T5 (ADR 0006).
 */
export function can(
  actor: Actor,
  code: PrivilegeCode,
  context: AccessContext = {},
): boolean {
  if (actor.status !== 'ACTIVE') return false
  if (isAssistantCode(code))
    return (
      actor.role === 'PARENT' &&
      openToAdults.has(code) &&
      assistantRequirements[code].every((needed) => can(actor, needed, context))
    )
  if (actor.role === 'PARENT') return true
  if (actor.role !== 'CHILD' || actor.guardianIds.length === 0) return false
  const mode = actor.grants.get(code)
  return (
    mode === 'AUTONOMOUS' ||
    (mode === 'WITH_ADULT' && context.adultPresent === true)
  )
}

/** The codes `actor` may use now, for its profile. */
export const heldPrivileges = (actor: Actor) =>
  privilegeCodes.filter((code) => can(actor, code))

/** Rule of a route (ADR 0003, table « route → code »). */
export type AccessRule =
  /** Outside the privileges, without a session. */
  | { kind: 'public' }
  /** Outside the privileges: any signed-in account, even pending. */
  | { kind: 'session' }
  /** An approved adult or a claimed child. */
  | { kind: 'active' }
  /** An approved adult. */
  | { kind: 'adult' }
  /** A claimed child, for its own pages. */
  | { kind: 'child' }
  /** An approved adult linked to the child named by the parameter. */
  | { kind: 'guardian'; param: 'childId' }
  /** The operator of the instance. */
  | { kind: 'operator' }
  /** Every code listed, the strictest mode of them applying. */
  | { kind: 'privilege'; codes: readonly PrivilegeCode[] }

export type Decision =
  | { allowed: true }
  | {
      allowed: false
      status: 401 | 403
      code: ApiErrorCode
      /** The code missing, for the journal and the mobile cache. */
      privilege?: PrivilegeCode
    }

/** Checks a rule for the account of a request, null without a session. */
export function authorize(
  actor: Actor | null,
  rule: AccessRule,
  context?: AccessContext,
): Decision {
  if (rule.kind === 'public') return { allowed: true }
  if (!actor) return { allowed: false, status: 401, code: 'UNAUTHENTICATED' }
  if (rule.kind === 'session') return { allowed: true }
  if (actor.status !== 'ACTIVE')
    return { allowed: false, status: 403, code: 'ACCOUNT_PENDING' }
  if (rule.kind === 'active') return { allowed: true }
  if (rule.kind !== 'privilege')
    return allowedBy(actor, rule, context?.params ?? {})
      ? { allowed: true }
      : { allowed: false, status: 403, code: 'FORBIDDEN' }
  const missing = rule.codes.find((code) => !can(actor, code, context))
  return missing
    ? {
        allowed: false,
        status: 403,
        code: 'PRIVILEGE_REQUIRED',
        privilege: missing,
      }
    : { allowed: true }
}

/** The rules on who the account is, once it is ACTIVE. */
function allowedBy(
  actor: Actor,
  rule: Exclude<
    AccessRule,
    { kind: 'public' | 'session' | 'active' | 'privilege' }
  >,
  params: Readonly<Record<string, string | undefined>>,
) {
  switch (rule.kind) {
    case 'child':
      return actor.role === 'CHILD'
    case 'adult':
      return isAdult(actor)
    case 'operator':
      return isAdult(actor) && actor.operator
    case 'guardian':
      return isAdult(actor) && actor.childIds.includes(params[rule.param] ?? '')
  }
}
