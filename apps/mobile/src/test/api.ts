import * as SecureStore from 'expo-secure-store'

type Reply = { status?: number; body?: unknown; html?: boolean }
type Route = Reply | ((request: Sent) => Reply | Promise<Reply>)

export interface Sent {
  method: string
  url: string
  path: string
  headers: Record<string, string>
  body: unknown
}

/** Stand-in of the Fetch reply, enough for the API client. */
function reply({ status = 200, body, html = false }: Reply) {
  return {
    ok: status >= 200 && status < 300,
    status,
    redirected: false,
    url: '',
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'content-type'
          ? html
            ? 'text/html'
            : 'application/json'
          : null,
    },
    json: async () => {
      if (status === 204 || html) throw new SyntaxError('No JSON')
      return body
    },
  }
}

/**
 * Replaces fetch with a router keyed by "METHOD /path" below /api/v1.
 * Unknown requests fail the test with a clear message.
 */
export function mockApi(routes: Record<string, Route>) {
  const calls: Sent[] = []
  globalThis.fetch = jest.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    const path = url.replace(/^https?:\/\/[^/]+\/api\/v1/, '').split('?')[0]!
    const headers: Record<string, string> = {}
    new Headers(init?.headers).forEach((value, name) => (headers[name] = value))
    const raw = init?.body
    const sent = {
      method,
      url,
      path,
      headers,
      body: typeof raw === 'string' ? (JSON.parse(raw) as unknown) : raw,
    }
    calls.push(sent)
    const route = routes[`${method} ${path}`]
    if (!route) throw new Error(`Unexpected request: ${method} ${path}`)
    return reply(typeof route === 'function' ? await route(sent) : route)
  }) as unknown as typeof fetch
  return calls
}

export function apiError(code: string, status: number, params?: object) {
  return { status, body: { error: { code, ...(params && { params }) } } }
}

/** The in-memory secure store of jest.setup.ts. */
export const secureStore = (
  SecureStore as unknown as {
    __store: Map<string, string>
  }
).__store

/** A Cloudflare Access token expiring at `exp` (seconds). */
export function accessToken(exp: number) {
  const encode = (value: object) =>
    btoa(JSON.stringify(value))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  return `${encode({ alg: 'RS256' })}.${encode({ exp })}.signature`
}

export const server = 'https://atelier.example.test'
export const profile = {
  id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f001',
  username: 'louve',
  displayName: 'Louve',
  role: 'LEARNER',
  age: 11,
}
export const device = {
  id: '5b0f7c1e-8a52-4a3b-9b4e-0c6f0d1a0001',
  name: 'Téléphone Android',
  createdAt: '2026-12-24T10:00:00.000Z',
  lastUsedAt: '2026-12-24T10:00:00.000Z',
  current: true,
}
export const deviceToken = 'a'.repeat(64)
export const info = { body: { name: 'Prométhée', apiVersion: 1 } }
export const resume = {
  body: {
    resume: {
      course: { slug: 'freecad', title: 'FreeCAD', locale: 'fr' },
      module: { slug: 'sketcher', title: 'Sketcher', locale: 'fr' },
      lesson: {
        slug: 'rectangle',
        title: 'Tracer un rectangle',
        locale: 'fr',
        minutes: 15,
        stepCount: 6,
      },
      step: 3,
    },
  },
}
