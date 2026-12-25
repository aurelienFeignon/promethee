import type { QueryClient } from '@tanstack/react-query'
import { ApiError, errorCode } from '@promethee/api-client'
import type { PrivilegeCode } from '@promethee/api-client'

/**
 * First element of the query keys whose data a privilege reads. A 403 on
 * the code drops them from memory and from the phone (ADR 0005, amended
 * 25/12/2026): a child no longer allowed reads nothing kept before.
 */
export const privilegeQueryRoots: Partial<
  Record<PrivilegeCode, readonly string[]>
> = {
  'courses.read': [
    'catalog',
    'course',
    'lesson',
    'learning-progress',
    'learning-resume',
    'learning-history',
    'lesson-bookmark',
    'lesson-completion',
    'exercise',
    'lesson-realization',
  ],
  'progress.write': ['lesson-realization'],
  'projects.read': [
    'projects',
    'project',
    'project-board',
    'project-materials',
  ],
  'inventory.read': [
    'inventory',
    'inventory-picker',
    'inventory-item',
    'project-materials',
  ],
  'library.read': ['artifacts', 'lesson-realization'],
  'skills.read': ['skills', 'learning-rewards'],
  'profile.photo': ['profile-photo'],
}

/** The privilege a 403 names, if it is a missing privilege. */
export function missingPrivilege(error: unknown) {
  if (errorCode(error) !== 'PRIVILEGE_REQUIRED') return null
  const privilege =
    error instanceof ApiError ? error.params?.privilege : undefined
  return typeof privilege === 'string' ? (privilege as PrivilegeCode) : null
}

/**
 * Drops the reads of `code`. A read still on screen keeps its error, which
 * tells the child to ask its parent, but loses its data: removing it would
 * only make the screen ask again.
 */
export function forgetPrivilege(queries: QueryClient, code: PrivilegeCode) {
  const roots = new Set(privilegeQueryRoots[code] ?? [])
  for (const query of queries
    .getQueryCache()
    .findAll({ predicate: ({ queryKey }) => roots.has(String(queryKey[0])) })) {
    if (query.getObserversCount() > 0)
      query.setState({ ...query.state, data: undefined, dataUpdatedAt: 0 })
    else queries.getQueryCache().remove(query)
  }
}
