import { useRef } from 'react'
import type { MutateOptions, UseMutationResult } from '@tanstack/react-query'

/**
 * A mutation that sends one write at a time. `run` is ignored while a
 * write is running: the flag is set before `mutate`, so a second tap that
 * comes before the next render sends nothing. `busy` disables the controls,
 * and `reset` leaves a running write alone.
 */
export function useExclusive<TData, TError, TVariables, TContext>(
  mutation: UseMutationResult<TData, TError, TVariables, TContext>,
) {
  const running = useRef(false)
  const run = (
    variables: TVariables,
    options: MutateOptions<TData, TError, TVariables, TContext> = {},
  ) => {
    if (running.current) return
    running.current = true
    mutation.mutate(variables, {
      ...options,
      onSettled(...settled) {
        running.current = false
        return options.onSettled?.(...settled)
      },
    })
  }
  /**
   * Clears the outcome of the last write, never a write still running:
   * resetting it would detach its callbacks, so the guard would never fall
   * and its success would be lost.
   */
  const reset = () => {
    if (!running.current) mutation.reset()
  }
  return {
    ...mutation,
    run,
    reset,
    busy: running.current || mutation.isPending,
  }
}
