// Set up before Testing Library, whose cleanup unmounts the screen after
// each test. TanStack Query tells its observers from a timer of 0 ms, so
// a reply that lands after the last assertion would update the screen
// outside act(): two turns of the event loop let it land inside act().
// Read here, Testing Library is already loaded by jest.setup.ts.
const realSetTimeout = globalThis.setTimeout

afterEach(async () => {
  const { act, screen } = jest.requireActual<
    typeof import('@testing-library/react-native')
  >('@testing-library/react-native')
  // Nothing rendered, or a test on fake timers that flushes its own.
  if ((screen as { isDetached?: boolean }).isDetached) return
  if (globalThis.setTimeout !== realSetTimeout) return
  for (let turn = 0; turn < 2; turn += 1)
    await act(() => new Promise((resolve) => realSetTimeout(resolve, 0)))
})
