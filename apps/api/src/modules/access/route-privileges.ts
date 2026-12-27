import type { PrivilegeCode } from '@promethee/contracts'
import type { AccessRule } from './access.js'

/**
 * Table « route → code » of ADR 0003 (amendment of 25/12/2026). Every route
 * of the API is listed here: the application refuses to start with a route
 * missing from it (`ruleOf`), and the tests answer 403 to a child without
 * the privilege on every route that needs one.
 */

const publicRoute = { kind: 'public' } as const
const session = { kind: 'session' } as const
const active = { kind: 'active' } as const
const adult = { kind: 'adult' } as const
const operator = { kind: 'operator' } as const
const child = { kind: 'child' } as const
const guardian = { kind: 'guardian', param: 'childId' } as const
const assistant = { kind: 'assistant' } as const
const codes = (...list: PrivilegeCode[]) =>
  ({ kind: 'privilege', codes: list }) as const

const lesson =
  '/api/v1/paths/:courseSlug/modules/:moduleSlug/lessons/:lessonSlug'
const reviews = '/api/v1/skills/first-sketch/practical-reviews'

export const routePrivileges: Readonly<Record<string, AccessRule>> = {
  // Outside the privileges (ADR 0003).
  'GET /health/live': publicRoute,
  'GET /health/ready': publicRoute,
  'GET /api/v1/info': publicRoute,
  'POST /api/v1/auth/login': publicRoute,
  'POST /api/v1/auth/logout': publicRoute,
  'POST /api/v1/auth/signup': publicRoute,
  'GET /api/v1/me': session,
  'POST /api/v1/me/invitation': session,
  'POST /api/v1/auth/devices/current/token': session,
  // The device sign-in checks its passwords itself: an adult, or a child
  // with the password of a linked adult typed on the device.
  'POST /api/v1/auth/devices': publicRoute,
  // A claimed child keeps the page « What your parents see ».
  'GET /api/v1/me/oversight': child,
  'GET /api/v1/me/journal': child,
  // The prints its adult said it started (ADR 0006, T8), as its parents see them.
  'GET /api/v1/me/print-launches': child,

  'GET /api/v1/me/photo': codes('profile.photo'),
  'POST /api/v1/me/photo': codes('profile.photo'),

  // Devices: the adult's own; a child may only sign its own device out.
  'GET /api/v1/auth/devices': adult,
  'DELETE /api/v1/auth/devices/:id': active,

  'GET /api/v1/users': adult,
  [`GET ${reviews}`]: adult,
  [`POST ${reviews}/:learnerId`]: adult,

  // Accounts, guardianship and privileges (T1).
  'GET /api/v1/accounts/pending': operator,
  'POST /api/v1/accounts/:id/approval': operator,
  'DELETE /api/v1/accounts/:id': operator,
  'POST /api/v1/auth/reconfirm': adult,
  'POST /api/v1/guardianship/claims': adult,
  'GET /api/v1/children': adult,
  'PUT /api/v1/children/:childId/birth': guardian,
  'PATCH /api/v1/children/:childId/privileges': guardian,
  'DELETE /api/v1/children/:childId/privileges/:code/block': guardian,
  'POST /api/v1/children/:childId/invitations': guardian,
  'GET /api/v1/children/:childId/journal': guardian,
  'GET /api/v1/children/:childId/print-launches': guardian,
  'GET /api/v1/children/:childId/devices': guardian,
  'DELETE /api/v1/children/:childId/devices/:id': guardian,
  // The assistant opened to a child (ADR 0006, T5): the grant with the
  // parent's key and consent, the child's own agreement, the parent code,
  // and the child's conversations, read by its guardians (ADR 0003,
  // « Journal »).
  'PUT /api/v1/children/:childId/assistant': guardian,
  'POST /api/v1/me/assistant/assent': child,
  'GET /api/v1/me/parent-code': adult,
  'PUT /api/v1/me/parent-code': adult,
  // A template past its age bounds, confirmed by the child's adult (T7).
  'POST /api/v1/me/parent-code/check': child,
  'GET /api/v1/children/:childId/agent/conversations': guardian,
  'GET /api/v1/children/:childId/agent/conversations/:id': guardian,
  'DELETE /api/v1/children/:childId/agent/conversations/:id': guardian,

  // Provider keys of the adult (ADR 0006, T2): an adult reaches its own.
  'GET /api/v1/provider-credentials': adult,
  'POST /api/v1/provider-credentials': adult,
  'PUT /api/v1/provider-credentials/:id': adult,
  'DELETE /api/v1/provider-credentials/:id': adult,

  // Conversations with the assistant (ADR 0006, T3 and T5): an approved
  // adult, or a child holding `ai.chat`, each reaching its own; the
  // service asks `can()` again with the session's presence of the adult.
  // A child never deletes one: its guardians read it (T5).
  'GET /api/v1/agent/conversations': assistant,
  'POST /api/v1/agent/conversations': assistant,
  'GET /api/v1/agent/conversations/:id': assistant,
  'DELETE /api/v1/agent/conversations/:id': adult,
  'POST /api/v1/agent/conversations/:id/messages': assistant,
  'POST /api/v1/agent/conversations/:id/stop': assistant,
  'GET /api/v1/agent/usage': assistant,
  // The daily limit of the adults, set by the operator.
  'GET /api/v1/settings/agent': operator,
  'PUT /api/v1/settings/agent': operator,

  'GET /api/v1/paths': codes('courses.read'),
  'GET /api/v1/paths/:courseSlug': codes('courses.read'),
  [`GET ${lesson}`]: codes('courses.read'),
  'GET /api/v1/me/progress': codes('courses.read'),
  'GET /api/v1/me/resume': codes('courses.read'),
  'GET /api/v1/me/learning-history': codes('courses.read'),
  [`GET ${lesson}/completion`]: codes('courses.read'),
  [`POST ${lesson}/completion`]: codes('courses.read', 'progress.write'),
  [`GET ${lesson}/bookmark`]: codes('courses.read'),
  [`POST ${lesson}/bookmark`]: codes('courses.read', 'progress.write'),
  [`GET ${lesson}/exercise`]: codes('courses.read'),
  [`POST ${lesson}/exercise`]: codes('courses.read', 'progress.write'),
  // The quiz of a lesson that opens a tool (ADR 0006, « Précisions des quiz »).
  [`GET ${lesson}/quiz`]: codes('courses.read'),
  [`POST ${lesson}/quiz/attempts`]: codes('courses.read', 'progress.write'),
  [`GET ${lesson}/realization`]: codes('progress.write', 'library.read'),
  [`PUT ${lesson}/realization`]: codes('progress.write', 'library.read'),
  [`DELETE ${lesson}/realization`]: codes('progress.write', 'library.read'),

  'GET /api/v1/me/skills': codes('skills.read'),
  'GET /api/v1/me/rewards': codes('skills.read'),

  'GET /api/v1/projects': codes('projects.read'),
  'GET /api/v1/projects/:id': codes('projects.read'),
  'GET /api/v1/projects/:id/tasks': codes('projects.read'),
  'POST /api/v1/projects': codes('projects.write'),
  'POST /api/v1/projects/:id/tasks': codes('projects.tasks.write'),
  'PATCH /api/v1/projects/:id/tasks/:taskId': codes('projects.tasks.write'),
  // The card « À valider » of a project (ADR 0006, T6): the service shows
  // a proposal to its author and to the adults, and checks again, for a
  // decision, `projects.tasks.write`, the mode and the adult's presence.
  'GET /api/v1/projects/:id/proposals': codes('projects.read'),
  'POST /api/v1/projects/:id/proposals/:proposalId/decision':
    codes('projects.read'),
  'GET /api/v1/projects/:id/artifacts': codes('projects.read', 'library.read'),
  'PUT /api/v1/projects/:id/artifacts/:artifactId': codes(
    'projects.write',
    'library.read',
  ),
  'DELETE /api/v1/projects/:id/artifacts/:artifactId': codes(
    'projects.write',
    'library.read',
  ),

  'GET /api/v1/inventory': codes('inventory.read'),
  'GET /api/v1/inventory/:id': codes('inventory.read'),
  'GET /api/v1/inventory/:id/adjustments': codes('inventory.read'),
  'POST /api/v1/inventory': codes('inventory.write'),
  'PATCH /api/v1/inventory/:id': codes('inventory.write'),
  'DELETE /api/v1/inventory/:id': codes('inventory.write'),
  'POST /api/v1/inventory/:id/adjustments': codes('inventory.write'),

  'GET /api/v1/projects/:id/materials': codes(
    'projects.read',
    'inventory.read',
  ),
  'POST /api/v1/projects/:id/materials': codes('materials.write'),
  'PATCH /api/v1/projects/:id/materials/:materialId': codes('materials.write'),
  'DELETE /api/v1/projects/:id/materials/:materialId': codes('materials.write'),
  'POST /api/v1/projects/:id/materials/consumption': codes('materials.consume'),

  'GET /api/v1/artifacts': codes('library.read'),
  'GET /api/v1/artifacts/:id/download': codes('library.read'),
  'POST /api/v1/artifacts': codes('library.upload'),
  'POST /api/v1/artifacts/templates/:slug': codes('library.upload'),
  // The print slip of a file (ADR 0006, T8): it starts nothing. The adult
  // says it started the print: its parent code on the child's account.
  'GET /api/v1/artifacts/:id/print-slip': codes('library.read'),
  'POST /api/v1/artifacts/:id/print-launches': codes('library.read'),
  // The check of a diagram (ADR 0006, T9): it reads the stock for « il
  // manque »; a child also needs its age and the lesson of the LED.
  'POST /api/v1/circuits/check': codes('inventory.read'),

  // Refused to a pending account; each notice is filtered by `can()`.
  'GET /api/v1/events': active,
}

/** Routes outside the table: the API documentation, served as is. */
export const undeclaredPrefixes = ['/api/docs'] as const

/**
 * Rule of a route; HEAD follows GET. Throws for a route missing from the
 * table, so that the application does not start with it.
 */
export function ruleOf(method: string, url: string): AccessRule | null {
  if (undeclaredPrefixes.some((prefix) => url.startsWith(prefix))) return null
  const rule = routePrivileges[`${method === 'HEAD' ? 'GET' : method} ${url}`]
  if (!rule) throw new Error(`Route without an access rule: ${method} ${url}`)
  return rule
}
