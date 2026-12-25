import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { ThemeProvider } from '@mui/material/styles'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nextProvider } from 'react-i18next'
import {
  MemoryRouter,
  Route,
  Routes,
  type InitialEntry,
} from 'react-router-dom'
import { vi } from 'vitest'
import { createI18n } from '@promethee/i18n'
import type { Locale } from '@promethee/i18n'
import { workshopPrivilegeCodes } from '@promethee/api-client'
import { theme } from '../theme'

type ReplyBody = { status?: number; body?: unknown; binary?: ArrayBuffer }
type Reply =
  | ReplyBody
  | ((request: { body: unknown; url: URL }) => ReplyBody | Promise<ReplyBody>)

/**
 * EventSource stand-in driven by the test. `mockApi` installs it and resets
 * the list of opened streams.
 */
export class FakeEventSource {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2
  static instances: FakeEventSource[] = []
  readyState = FakeEventSource.CONNECTING
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  readonly url: string
  readonly init?: EventSourceInit

  constructor(url: string, init?: EventSourceInit) {
    this.url = url
    this.init = init
    FakeEventSource.instances.push(this)
  }

  close() {
    this.readyState = FakeEventSource.CLOSED
  }

  /** The server accepted the stream. */
  open() {
    this.readyState = FakeEventSource.OPEN
    this.onopen?.(new Event('open'))
  }

  /** The server sent an unnamed event. */
  send(data: string) {
    this.onmessage?.(new MessageEvent('message', { data }))
  }

  /** The connection dropped; `closed` when the browser gives up. */
  fail(closed = false) {
    this.readyState = closed
      ? FakeEventSource.CLOSED
      : FakeEventSource.CONNECTING
    this.onerror?.(new Event('error'))
  }
}

/**
 * Replaces fetch with a router keyed by "METHOD /path" (query string
 * excluded). Unknown requests fail the test with a clear message.
 */
export function mockApi(routes: Record<string, Reply>) {
  const calls: { method: string; path: string; url: URL; body: unknown }[] = []
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost')
      const method = init?.method ?? 'GET'
      const path = url.pathname.replace(/^\/api\/v1/, '')
      const key = `${method} ${path}`
      const raw = init?.body
      const body =
        typeof raw === 'string'
          ? (JSON.parse(raw) as unknown)
          : (raw ?? undefined)
      calls.push({ method, path, url, body })
      const route = routes[key]
      if (!route) throw new Error(`Unexpected request: ${key}`)
      const reply =
        typeof route === 'function' ? await route({ body, url }) : route
      const status = reply.status ?? 200
      if (reply.binary) return new Response(reply.binary, { status })
      if (status === 204) return new Response(null, { status })
      return Response.json(reply.body ?? null, { status })
    },
  )
  vi.stubGlobal('fetch', fetchMock)
  FakeEventSource.instances = []
  vi.stubGlobal('EventSource', FakeEventSource)
  return { calls, fetchMock }
}

/** An error reply understood by the API client. */
export function apiError(
  code: string,
  status = 500,
  params?: Record<string, string | number | boolean>,
) {
  return { status, body: { error: { code, ...(params && { params }) } } }
}

/** A promise whose resolution is driven by the test. */
export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

export async function renderWithProviders(
  ui: ReactElement,
  {
    route = '/',
    path = '*',
    language = 'fr',
  }: { route?: InitialEntry; path?: string; language?: Locale } = {},
) {
  const i18n = await createI18n(language)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const view = render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme} defaultMode="dark">
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path={path} element={ui} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>
    </I18nextProvider>,
  )
  return { ...view, i18n, client }
}

export const learner = {
  id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f001',
  username: 'louve',
  displayName: 'Louve',
  role: 'CHILD' as const,
  status: 'ACTIVE' as const,
  operator: false,
  age: 11,
  privileges: [...workshopPrivilegeCodes],
}
export const parent = {
  id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f002',
  username: 'papa',
  displayName: 'Papa',
  role: 'PARENT' as const,
  status: 'ACTIVE' as const,
  operator: true,
  age: null,
  privileges: [...workshopPrivilegeCodes],
}

/** A 1-triangle binary STL measuring 40 × 25 × 5 mm. */
export function sampleStl() {
  const buffer = new ArrayBuffer(134)
  const view = new DataView(buffer)
  view.setUint32(80, 1, true)
  ;[0, 0, 0, 40, 0, 0, 0, 25, 5].forEach((value, index) =>
    view.setFloat32(96 + index * 4, value, true),
  )
  return buffer
}
