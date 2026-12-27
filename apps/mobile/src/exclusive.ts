import { useMemo, useReducer, useRef } from 'react'
import type { UseMutationResult } from '@tanstack/react-query'

/** What the caller of one write does with its outcome. */
export interface RunCallbacks<TData, TError, TVariables> {
  onSuccess?: (data: TData, variables: TVariables) => unknown
  onError?: (error: TError, variables: TVariables) => unknown
  onSettled?: (
    data: TData | undefined,
    error: TError | null,
    variables: TVariables,
  ) => unknown
}

/**
 * A mutation that sends one write at a time. `run` is ignored while a
 * write is running: the flag is set before the write starts, so a second
 * tap that comes before the next render sends nothing. `busy` disables the
 * controls.
 *
 * The caller's callbacks hang on the promise of the write, not on the
 * observer of the mutation: `reset` may clear the outcome shown at any
 * time, and the write still frees the flag and runs its callbacks.
 */
export function useExclusive<TData, TError, TVariables, TContext>(
  mutation: UseMutationResult<TData, TError, TVariables, TContext>,
) {
  const running = useRef(false)
  // Renders again when the flag changes: the controls wait at once, and
  // come back even after a reset.
  const [, rerender] = useReducer((count: number) => count + 1, 0)
  const run = (
    variables: TVariables,
    callbacks: RunCallbacks<TData, TError, TVariables> = {},
  ) => {
    if (running.current) return
    running.current = true
    rerender()
    void mutation
      .mutateAsync(variables)
      .finally(() => {
        running.current = false
        rerender()
      })
      .then(
        (data) => {
          callbacks.onSuccess?.(data, variables)
          callbacks.onSettled?.(data, null, variables)
        },
        (error: TError) => {
          callbacks.onError?.(error, variables)
          callbacks.onSettled?.(undefined, error, variables)
        },
      )
  }
  return { ...mutation, run, busy: running.current || mutation.isPending }
}

/**
 * A secret, such as the parent code, for the one write that sends it. It
 * is no variable of the mutation, so that it never enters the cache of the
 * queries nor of the mutations: it waits in a ref. `take`, called by the
 * request, reads it once and empties it. `put` sets it for the next write
 * and wraps its callbacks so that it is emptied once that write settled:
 * a tap that `run` ignored, a write under way, set it once more, and it
 * must never wait for a later request.
 */
export function useSecretOnce() {
  const secret = useRef('')
  return useMemo(
    () => ({
      take() {
        const value = secret.current
        secret.current = ''
        return value
      },
      put<TData, TError, TVariables>(
        value: string,
        callbacks: RunCallbacks<TData, TError, TVariables>,
      ): RunCallbacks<TData, TError, TVariables> {
        secret.current = value
        return {
          ...callbacks,
          onSettled: (...settled) => {
            secret.current = ''
            return callbacks.onSettled?.(...settled)
          },
        }
      },
    }),
    [],
  )
}
