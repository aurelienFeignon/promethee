import { configure } from '@testing-library/react-native'
import { timeoutManager } from '@tanstack/react-query'
import { heldReplies, unexpectedRequests } from './src/test/api'

// Native modules replaced for the tests: an in-memory secure store, a
// French device, a file picker and a WebView stand-in that the tests drive.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>()
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
    __store: store,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value)
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key)
    }),
  }
})

// The app's files in memory, by URI: enough of expo-file-system for the
// offline cache.
jest.mock('expo-file-system', () => {
  const files = new Map<string, Uint8Array>()
  class File {
    uri: string
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts
        .map((part) => (typeof part === 'string' ? part : part.uri))
        .join('/')
    }
    get exists() {
      return files.has(this.uri)
    }
    delete() {
      if (!files.delete(this.uri)) throw new Error('No such file')
    }
    async bytes() {
      const content = files.get(this.uri)
      if (!content) throw new Error('No such file')
      return content.slice()
    }
    async write(content: Uint8Array) {
      files.set(this.uri, content.slice())
    }
    async move(to: File, { overwrite = false } = {}) {
      const content = files.get(this.uri)
      if (!content || (to.exists && !overwrite)) throw new Error('No move')
      files.delete(this.uri)
      files.set(to.uri, content)
      this.uri = to.uri
    }
  }
  return {
    __files: files,
    File,
    Paths: { document: { uri: 'file:///data/documents' } },
  }
})

// Random bytes of Node in place of the system's.
jest.mock('expo-crypto', () => ({
  getRandomBytes: (count: number) =>
    new Uint8Array(jest.requireActual('crypto').randomBytes(count)),
}))

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'fr-FR' }],
}))

jest.mock('react-native-webview', () => {
  const { View } = jest.requireActual('react-native')
  const { createElement } = jest.requireActual('react')
  return {
    WebView: (props: Record<string, unknown>) =>
      createElement(View, { ...props, testID: props.testID }),
  }
})

// The system file picker, cancelled unless a test picks a file.
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}))

// Without native insets the provider renders nothing: use its mock.
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
)

// Each test starts without a cache on the phone.
beforeEach(() => {
  ;(
    jest.requireMock('expo-file-system') as { __files: Map<string, unknown> }
  ).__files.clear()
})

// The CI runner and the shared server can be slow: wait up to 5 s.
configure({ asyncUtilTimeout: 5000 })

// TanStack Query waits on timers: the offline cache writes at most once a
// second, and a query is forgotten after its gcTime. Unmounting the app
// leaves the write it asked last pending: it fired during the next test, or
// kept the Jest worker alive after its last file ("A worker process has
// failed to exit gracefully"). Here these timers never hold the process,
// and those left once Testing Library has unmounted the app are cleared.
type Timer = ReturnType<typeof setTimeout>
const queryTimers = new Set<Timer>()
const track = (timer: Timer) => {
  ;(timer as { unref?: () => void }).unref?.()
  queryTimers.add(timer)
  return timer
}
timeoutManager.setTimeoutProvider<Timer>({
  setTimeout: (callback, delay) => {
    const timer = track(
      setTimeout(() => {
        queryTimers.delete(timer)
        callback()
      }, delay),
    )
    return timer
  },
  clearTimeout: (timer) => {
    if (timer !== undefined) queryTimers.delete(timer)
    clearTimeout(timer)
  },
  setInterval: (callback, delay) => track(setInterval(callback, delay)),
  clearInterval: (timer) => {
    if (timer !== undefined) queryTimers.delete(timer)
    clearInterval(timer)
  },
})

afterEach(() => {
  // Registered after the cleanup of Testing Library, so run after it.
  queryTimers.forEach((timer) => {
    clearTimeout(timer)
    clearInterval(timer)
  })
  queryTimers.clear()
  heldReplies.clear()
  // A request without a route fails its test, even when the screen copes.
  const unexpected = unexpectedRequests.splice(0)
  expect(unexpected).toEqual([])
})
