import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query'
import { useExclusive } from './exclusive'

// No garbage collection timer is left behind the tests.
const queries = new QueryClient({
  defaultOptions: { mutations: { gcTime: Infinity } },
})
afterEach(() => queries.clear())

function renderExclusive(write: (value: number) => Promise<number>) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queries}>{children}</QueryClientProvider>
  )
  return renderHook(() => useExclusive(useMutation({ mutationFn: write })), {
    wrapper,
  })
}

it('sends one write for two runs before the next render', async () => {
  let finish: (value: number) => void = () => {}
  const write = jest.fn<Promise<number>, [number]>(
    () => new Promise((resolve) => (finish = resolve)),
  )
  const settled = jest.fn()
  const { result } = await renderExclusive(write)

  await act(async () => {
    result.current.run(1, { onSettled: settled })
    result.current.run(2)
  })
  expect(write).toHaveBeenCalledTimes(1)
  expect(write.mock.calls[0]![0]).toBe(1)
  await waitFor(() => expect(result.current.busy).toBe(true))

  // Once settled, the caller's callback runs and a new write may start.
  await act(async () => finish(1))
  await waitFor(() => expect(result.current.busy).toBe(false))
  expect(settled).toHaveBeenCalledWith(1, null, 1)
  await act(async () => result.current.run(3))
  expect(write).toHaveBeenCalledTimes(2)
})

it('frees the guard after a failed write', async () => {
  const write = jest.fn(async () => {
    throw new Error('refused')
  })
  const failed = jest.fn()
  const settled = jest.fn()
  const { result } = await renderExclusive(write)
  await act(async () =>
    result.current.run(1, { onError: failed, onSettled: settled }),
  )
  await waitFor(() => expect(result.current.isError).toBe(true))
  await waitFor(() => expect(failed).toHaveBeenCalledWith(expect.any(Error), 1))
  expect(settled).toHaveBeenCalledWith(undefined, expect.any(Error), 1)
  expect(result.current.busy).toBe(false)
  await act(async () => result.current.run(2))
  expect(write).toHaveBeenCalledTimes(2)
})

it('keeps the callbacks of a write reset while it runs', async () => {
  let finish: (value: number) => void = () => {}
  const write = jest.fn<Promise<number>, [number]>(
    () => new Promise((resolve) => (finish = resolve)),
  )
  const succeeded = jest.fn()
  const { result } = await renderExclusive(write)
  await act(async () => result.current.run(1, { onSuccess: succeeded }))
  await act(async () => result.current.reset())
  await act(async () => finish(1))
  // The caller's callbacks still run, and the guard falls.
  await waitFor(() => expect(succeeded).toHaveBeenCalled())
  expect(result.current.busy).toBe(false)
  await act(async () => result.current.reset())
  await waitFor(() => expect(result.current.isIdle).toBe(true))
  await act(async () => result.current.run(2))
  expect(write).toHaveBeenCalledTimes(2)
})
