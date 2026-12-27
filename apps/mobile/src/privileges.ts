import type { QueryClient } from '@tanstack/react-query'
import { ApiError, errorCode, isPrivilegeCode } from '@promethee/api-client'
import type { PrivilegeCode, Profile } from '@promethee/api-client'

/**
 * The adult's assistant and the provider keys are an approved adult's
 * (ADR 0006, T3 and T4).
 */
export const isActiveAdult = (profile: Profile | undefined) =>
  profile?.role === 'PARENT' && profile.status === 'ACTIVE'

/**
 * A claimed child reaches its own assistant (T5), whose screen tells it
 * whether a parent opened it; it never sees a provider key.
 */
export const isActiveChild = (profile: Profile | undefined) =>
  profile?.role === 'CHILD' && profile.status === 'ACTIVE'

/**
 * The entry « Demander à l’assistant »: an approved adult, or a claimed
 * child, whose screen then tells whether a parent opened its assistant.
 */
export const canOpenAssistant = (profile: Profile | undefined) =>
  isActiveAdult(profile) || isActiveChild(profile)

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
