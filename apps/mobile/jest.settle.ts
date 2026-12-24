import { act } from 'react'

// Set up before Testing Library, whose cleanup unmounts the screen after
// each test: a reply that lands after the last assertion updates the
// screen inside act(), as React asks, rather than with a warning. TanStack
// Query tells its observers from a timer; a test on fake timers flushes
// its own.
const realSetTimeout = globalThis.setTimeout

afterEach(async () => {
  if (globalThis.setTimeout !== realSetTimeout) return
  for (let tick = 0; tick < 3; tick += 1)
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)))
})
