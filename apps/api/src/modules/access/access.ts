import {
  adultAssistantCodes,
  assistantNoticeVersion,
  assistantRequirements,
  childAssistantCodes,
  isAssistantCode,
  privilegeCodes,
} from '@promethee/contracts'
import { autonomyAllowed } from '../auth/age.js'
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
  /** The guardian who granted each privilege, null when unknown. */
  grantors: ReadonlyMap<string, string | null>
  /** A child's `ai.chat` (ADR 0006, T5), or null. */
  assistant: AssistantGrant | null
  /** Birth year and month, never the day; null when unknown. */
  birth: { year: number; month: number } | null
  /**
   * The parent let the child add alone the steps « Je fais seul » of a
   * plan (`config` of `ai.plan.propose`, T6).
   */
  planSelfApply?: boolean
}

/** The `ai.chat` of a child: its key, its mode and the two accords. */
export interface AssistantGrant {
  /** The key of the grantor named in `config`, null when unreadable. */
  credentialId: string | null
  grantedById: string | null
  mode: PrivilegeMode
  noticeVersion: string | null
  /** The parent agreed to the current notice. */
  consented: boolean
  /** The child agreed to it on its own account. */
  assented: boolean
}

/** A grant row as the repositories read it; the T5 columns are optional. */
interface GrantRecord {
  code: string
  mode: PrivilegeMode
  grantedById?: string | null
  config?: unknown
  noticeVersion?: string | null
  consentAt?: Date | null
  childAssentAt?: Date | null
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The key named in the `config` of an `ai.chat`, or null. */
export function credentialOf(config: unknown) {
  const id =
    config && typeof config === 'object' && 'credentialId' in config
      ? config.credentialId
      : null
  return typeof id === 'string' && uuid.test(id) ? id : null
}

/** The `selfApply` of the `config` of an `ai.plan.propose` (T6). */
function selfApplyOf(config: unknown) {
  return Boolean(
    config &&
    typeof config === 'object' &&
    'selfApply' in config &&
    config.selfApply === true,
  )
}

/** The plans of a child among its grants (T6), or null without them. */
export function planOf(rows: readonly { code: string; config?: unknown }[]) {
  const plan = rows.find(({ code }) => code === 'ai.plan.propose')
  return plan ? { selfApply: selfApplyOf(plan.config) } : null
}

function assistantOf(rows: readonly GrantRecord[]): AssistantGrant | null {
  const row = rows.find(({ code }) => code === 'ai.chat')
  if (!row) return null
  const current = row.noticeVersion === assistantNoticeVersion
  return {
    credentialId: credentialOf(row.config),
    grantedById: row.grantedById ?? null,
    mode: row.mode,
    noticeVersion: row.noticeVersion ?? null,
    consented: current && Boolean(row.consentAt),
    assented: current && Boolean(row.childAssentAt),
  }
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
  privileges: GrantRecord[]
  birthYear?: number | null
  birthMonth?: number | null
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
    grantors: new Map(
      account.privileges.map(({ code, grantedById }) => [
        code,
        grantedById ?? null,
      ]),
    ),
    assistant: assistantOf(account.privileges),
    planSelfApply: planOf(account.privileges)?.selfApply ?? false,
    birth:
      account.birthYear == null || account.birthMonth == null
        ? null
        : { year: account.birthYear, month: account.birthMonth },
  }
}

/** Context of the request. */
export interface AccessContext {
  /**
   * The parent code was typed for the child's current session (T5): for
   * the assistant, the session is the conversation opened with it.
   */
  adultPresent?: boolean
  /** Parameters of the route, for a rule naming one of them. */
  params?: Readonly<Record<string, string | undefined>>
}

export const isAdult = (actor: Actor) =>
  actor.role === 'PARENT' && actor.status === 'ACTIVE'

const openToAdults = new Set<string>(adultAssistantCodes)
const openToChildren = new Set<string>(childAssistantCodes)

/**
 * A child's code of the assistant, mode aside (ADR 0006, T5 to T8):
 * tiers 1 and 2, the plans of tier 4, the templates and the print slip
 * of tier 5 (`childAssistantCodes`), granted by a guardian still
 * linked ACTIVE; `ai.chat` with a key and both accords to the current
 * notice, another code with the codes it requires (`assistantRequirements`).
 */
function childAssistantHolds(
  actor: Actor,
  code: PrivilegeCode,
  context: AccessContext,
) {
  if (!openToChildren.has(code)) return false
  const grantor = actor.grantors.get(code)
  if (!grantor || !actor.guardianIds.includes(grantor)) return false
  if (code !== 'ai.chat')
    return assistantRequirements[
      code as keyof typeof assistantRequirements
    ].every((needed) => can(actor, needed, context))
  const grant = actor.assistant
  return Boolean(grant?.credentialId && grant.consented && grant.assented)
}

/**
 * Whether `actor` may use `code` now. A pending account holds nothing. An
 * approved adult holds the workshop, the conversation with the assistant
 * (`ai.chat`, T3), its read tools (T4), its plans (T6), the templates
 * (T7) and the print slip (T8) of tier 5 (`adultAssistantCodes`), each
 * with the codes it requires (`assistantRequirements`). A child holds a
 * code only with an ACTIVE link and a grant whose mode the session
 * satisfies; a code of the assistant also needs `childAssistantHolds`
 * (T5). Tier 3 and the bill of materials stay closed to everyone.
 */
export function can(
  actor: Actor,
  code: PrivilegeCode,
  context: AccessContext = {},
): boolean {
  if (actor.status !== 'ACTIVE') return false
  if (actor.role === 'PARENT')
    return (
      !isAssistantCode(code) ||
      (openToAdults.has(code) &&
        assistantRequirements[code].every((needed) =>
          can(actor, needed, context),
        ))
    )
  if (actor.role !== 'CHILD' || actor.guardianIds.length === 0) return false
  const mode = actor.grants.get(code)
  if (!mode) return false
  if (isAssistantCode(code) && !childAssistantHolds(actor, code, context))
    return false
  // A code of the assistant is never autonomous before 9 (A3), even when
  // stored so before the rule or before a correction of the birth month.
  const autonomous =
    mode === 'AUTONOMOUS' &&
    (!isAssistantCode(code) || autonomyAllowed(actor.birth, new Date()))
  // Otherwise the mode is WITH_ADULT, as stored or as read before 9.
  return autonomous || context.adultPresent === true
}

/**
 * The account may reach the assistant's routes: an approved adult, or a
 * child holding `ai.chat` whatever its mode. Each turn then asks `can()`
 * with the session's own presence of the adult.
 */
export const mayReachAssistant = (actor: Actor) =>
  isAdult(actor) || can(actor, 'ai.chat', { adultPresent: true })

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
  /** An approved adult, or a child holding `ai.chat` (T5). */
  | { kind: 'assistant' }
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
  if (rule.kind === 'assistant')
    return mayReachAssistant(actor)
      ? { allowed: true }
      : actor.role === 'CHILD'
        ? {
            allowed: false,
            status: 403,
            code: 'PRIVILEGE_REQUIRED',
            privilege: 'ai.chat',
          }
        : { allowed: false, status: 403, code: 'FORBIDDEN' }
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
    { kind: 'public' | 'session' | 'active' | 'assistant' | 'privilege' }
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
