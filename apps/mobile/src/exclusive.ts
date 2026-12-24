import { useRef } from 'react'
import type { MutateOptions, UseMutationResult } from '@tanstack/react-query'

/**
 * A mutation that sends one write at a time. `run` is ignored while a
 * write is running: the flag is set before `mutate`, so a second tap that
 * comes before the next render sends nothing. `busy` disables the controls.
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
  return { ...mutation, run, busy: running.current || mutation.isPending }
}
