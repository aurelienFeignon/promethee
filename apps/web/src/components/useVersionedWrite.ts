import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'
import { ConflictError } from '@promethee/api-client'

/**
 * A write carrying the version the client knows. A 409 keeps the newer
 * state in `current` (of type `C`), which the form shows before the person
 * writes again; the conflict notice lasts until the next attempt.
 * `onSettled` refreshes the caches, whatever the outcome.
 */
export function useVersionedWrite<T, V = void, C = unknown>({
  write,
  onSuccess,
  onConflict,
  onSettled,
}: {
  write: (variables: V) => Promise<T>
  onSuccess: (result: T, variables: V) => void
  onConflict?: (current: C, variables: V) => void
  onSettled?: (error: Error | null, variables: V) => unknown
}): {
  mutation: UseMutationResult<T, Error, V>
  current: C | null
  conflict: boolean
  /** Errors other than the conflict, for `QueryState`. */
  error: Error | null
} {
  const [current, setCurrent] = useState<C | null>(null)
  const mutation = useMutation<T, Error, V>({
    mutationFn: write,
    onSuccess: (result, variables) => onSuccess(result, variables),
    onError(error, variables) {
      if (!(error instanceof ConflictError)) return
      // The client checked it against the conflict schema of the route.
      const newer = error.current as C
      setCurrent(newer)
      onConflict?.(newer, variables)
    },
    onSettled: (_result, error, variables) => onSettled?.(error, variables),
  })
  const conflict = mutation.error instanceof ConflictError
  return {
    mutation,
    current,
    conflict,
    error: conflict ? null : mutation.error,
  }
}
