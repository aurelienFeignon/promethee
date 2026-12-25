import type { QueryClient } from '@tanstack/react-query'
import { ApiError, errorCode, isPrivilegeCode } from '@promethee/api-client'
import type { PrivilegeCode } from '@promethee/api-client'

/** The privilege a 403 names, if it is a missing privilege. */
export function missingPrivilege(error: unknown) {
  if (errorCode(error) !== 'PRIVILEGE_REQUIRED') return null
  const privilege =
    error instanceof ApiError ? error.params?.privilege : undefined
  return typeof privilege === 'string' && isPrivilegeCode(privilege)
    ? privilege
    : null
}

/**
 * Drops the reads that need `code`, as their `meta.privileges` declare
 * (`cache.ts`), from memory and from the phone (ADR 0005, amended
 * 25/12/2026): a child no longer allowed reads nothing kept before. A read
 * still on screen takes the refusal as its error, which tells the child to
 * ask its parent; removing it would only make the screen ask again.
 */
export function forgetPrivilege(
  queries: QueryClient,
  code: PrivilegeCode,
  error: unknown,
) {
  const cache = queries.getQueryCache()
  for (const query of cache.findAll({
    predicate: ({ meta }) => meta?.privileges?.includes(code) === true,
  })) {
    if (query.getObserversCount() > 0)
      query.setState({
        ...query.state,
        data: undefined,
        dataUpdatedAt: 0,
        error: error as Error,
        errorUpdatedAt: Date.now(),
        status: 'error',
        fetchStatus: 'idle',
      })
    else cache.remove(query)
  }
}
