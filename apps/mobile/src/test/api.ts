import { act } from '@testing-library/react-native'
import { workshopPrivilegeCodes } from '@promethee/api-client'
import * as SecureStore from 'expo-secure-store'

export type Reply = {
  status?: number
  body?: unknown
  html?: boolean
  /** A `text/event-stream` body the test writes to (`eventStream`). */
  stream?: EventStream
}
type Route = Reply | ((request: Sent) => Reply | Promise<Reply>)

export interface Sent {
  method: string
  url: string
  path: string
  headers: Record<string, string>
  body: unknown
}

/**
 * A stream of Server-Sent Events that the test writes as the API would:
 * each `send` is one `data:` frame, `cut` breaks the connection, `end`
 * closes it. An abort of the request rejects the read under way.
 */
export function eventStream() {
  const chunks: (Uint8Array | Error | null)[] = []
  let waiting: (() => void) | null = null
  const encoder = new TextEncoder()
  const push = (chunk: Uint8Array | Error | null) =>
    act(async () => {
      chunks.push(chunk)
      waiting?.()
    })
  const read = async (): Promise<ReadableStreamReadResult<Uint8Array>> => {
    while (!chunks.length)
      await new Promise<void>((resolve) => (waiting = resolve))
    waiting = null
    const chunk = chunks.shift()!
    if (chunk instanceof Error) throw chunk
    return chunk
      ? { done: false, value: chunk }
      : { done: true, value: undefined }
  }
  return {
    body: { getReader: () => ({ read }) },
    /** One event, possibly split in two pieces of bytes. */
    send: (event: object, split = false) => {
      const frame = encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
      if (!split) return push(frame)
      const half = Math.floor(frame.length / 2)
      chunks.push(frame.slice(0, half))
      return push(frame.slice(half))
    },
    /** The comment the API sends every 25 s. */
    ping: () => push(encoder.encode(': ping\n\n')),
    end: () => push(null),
    cut: () => push(new TypeError('Network request failed')),
    /** Rejects the next read, as an abort of the request does. */
    abort: (reason: unknown) => {
      chunks.push(reason instanceof Error ? reason : new Error(String(reason)))
      waiting?.()
    },
  }
}

export type EventStream = ReturnType<typeof eventStream>

/** Stand-in of the Fetch reply, enough for the API client. */
function reply(
  { status = 200, body, html = false, stream }: Reply,
  signal?: AbortSignal | null,
) {
  if (stream) {
    signal?.addEventListener('abort', () => stream.abort(signal.reason))
    return {
      ok: true,
      status,
      redirected: false,
      url: '',
      headers: {
        get: (name: string) =>
          name.toLowerCase() === 'content-type' ? 'text/event-stream' : null,
      },
      body: stream.body,
    }
  }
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
    /** A local file read by the app: the body stands for its content. */
    blob: async () => body,
  }
}

/** Reads of the home beyond the resume card, empty: tests spread them. */
export const homeReads = {
  'GET /paths': { body: [] },
  'GET /me/learning-history': { body: { entries: [], hasMore: false } },
  'GET /me/rewards': { body: { lessons: 0, points: 0, badges: [] } },
} satisfies Record<string, Route>

/** Reads of « Mon compte », without photo, other device nor key. */
export const accountReads = {
  'GET /me/photo': { body: { image: null } },
  'GET /auth/devices': { body: [] },
  'GET /provider-credentials': { body: [] },
} satisfies Record<string, Route>

/** Requests no route answered, failed by `jest.setup.ts` after each test. */
export const unexpectedRequests: string[] = []

/** Replies held by `holdReplies`, dropped by `jest.setup.ts` after each test. */
export const heldReplies = new Map<string, Promise<void>>()

/**
 * Holds the replies to "METHOD /path" until the returned function releases
 * them: the test sees the screen before the reply lands, however fast or
 * slow the runner. The request is sent, and counted, at once.
 */
export function holdReplies(request: string) {
  let release = () => {}
  heldReplies.set(request, new Promise<void>((resolve) => (release = resolve)))
  return () =>
    act(async () => {
      heldReplies.delete(request)
      release()
    })
}

/**
 * Replaces fetch with a router keyed by "METHOD /path" below /api/v1; a
 * route ending in `/:id` answers any identifier the exact routes leave.
 * Unknown requests fail the test with a clear message once it ends.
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
    // A path ending in an identifier may match a route ending in `:id`.
    const route =
      routes[`${method} ${path}`] ??
      routes[`${method} ${path.replace(/\/[0-9a-f-]{36}$/, '/:id')}`]
    if (!route) {
      // The client turns a failed fetch into an error the screen shows:
      // the test fails after it ends.
      unexpectedRequests.push(`${method} ${path}`)
      throw new Error(`Unexpected request: ${method} ${path}`)
    }
    await heldReplies.get(`${method} ${path}`)
    return reply(
      typeof route === 'function' ? await route(sent) : route,
      init?.signal,
    )
  }) as unknown as typeof fetch
  return calls
}

/**
 * `mockApi` on a phone whose network can be cut: while `network.online`
 * is false, every route fails as a lost network.
 */
export function offlineServer(routes: Record<string, Reply>) {
  const network = { online: true }
  const calls = mockApi(
    Object.fromEntries(
      Object.entries(routes).map(([route, reply]) => [
        route,
        () => {
          if (!network.online) throw new TypeError('Network request failed')
          return reply
        },
      ]),
    ),
  )
  return { calls, network }
}

/** Requests sent with this method to this path. */
export const sentTo = (calls: Sent[], method: string, path: string) =>
  calls.filter((call) => call.method === method && call.path === path)

/** An error reply; `extra` joins the body, as the state of a 409. */
export function apiError(
  code: string,
  status: number,
  params?: object,
  extra: object = {},
) {
  return {
    status,
    body: { error: { code, ...(params && { params }) }, ...extra },
  }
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
  role: 'CHILD',
  status: 'ACTIVE',
  operator: false,
  age: 11,
  privileges: [...workshopPrivilegeCodes],
}
/** An approved parent, operator of the workshop. */
export const parentProfile = {
  ...profile,
  id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f002',
  username: 'papa',
  displayName: 'Papa',
  role: 'PARENT',
  operator: true,
  age: null,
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

/** Published content and learner data of the course screens. */
export const learning = {
  catalog: [
    {
      slug: 'freecad',
      title: 'FreeCAD',
      summary: 'Dessiner des pièces en 3D.',
      locale: 'fr',
      audience: { minAge: 9, maxAge: null },
    },
    {
      slug: 'electronics',
      title: 'Electronics',
      summary: 'Circuits in English only.',
      locale: 'en',
      audience: { minAge: 12, maxAge: 14 },
    },
  ],
  course: {
    slug: 'freecad',
    title: 'FreeCAD',
    summary: 'Dessiner des pièces en 3D.',
    locale: 'fr',
    audience: { minAge: 9, maxAge: null },
    modules: [
      {
        slug: 'discovery',
        title: 'Découverte',
        locale: 'fr',
        lessons: [
          {
            slug: 'interface',
            title: 'L’interface',
            locale: 'fr',
            minutes: 10,
          },
          {
            slug: 'first-sketch',
            title: 'Première esquisse',
            locale: 'fr',
            minutes: 20,
          },
        ],
      },
      {
        slug: 'parts',
        title: 'Pièces',
        locale: 'fr',
        lessons: [
          { slug: 'pad', title: 'Protrusion', locale: 'fr', minutes: 15 },
        ],
      },
    ],
  },
  progress: {
    courses: [
      {
        slug: 'freecad',
        completedLessons: 1,
        totalLessons: 3,
        status: 'IN_PROGRESS',
        modules: [
          {
            slug: 'discovery',
            completedLessons: 1,
            totalLessons: 2,
            status: 'IN_PROGRESS',
          },
          {
            slug: 'parts',
            completedLessons: 0,
            totalLessons: 1,
            status: 'NOT_STARTED',
          },
        ],
      },
    ],
  },
  lesson: {
    slug: 'first-sketch',
    title: 'Première esquisse',
    locale: 'fr',
    minutes: 20,
    courseSlug: 'freecad',
    moduleSlug: 'discovery',
    summary: 'Tracer un rectangle de 40 × 25 mm.',
    steps: [
      {
        title: 'Ouvrir Sketcher',
        instruction: 'Crée une esquisse.',
        figure: null,
      },
      {
        title: 'Tracer',
        instruction: 'Trace un rectangle.\n\nPeu importe la taille.',
        figure: {
          svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 25"><rect width="40" height="25" fill="none" stroke="#0f172a"/></svg>',
          alt: 'Rectangle de 40 sur 25 mm posé sur l’origine.',
        },
      },
      { title: 'Coter', instruction: 'Donne 40 et 25 mm.', figure: null },
    ],
  },
  exercise: {
    prompt: 'Quelle contrainte fixe une longueur ?',
    choices: { a: 'Une cote', b: 'Une coïncidence', c: 'Une symétrie' },
    locale: 'fr',
    result: null,
  },
  /** A quiz of a lesson that opens a tool, before any attempt. */
  quiz: {
    locale: 'fr',
    questions: [
      {
        prompt: 'Qui lance l’impression ?',
        choices: { a: 'L’adulte', b: 'L’enfant seul', c: 'Personne' },
      },
      {
        prompt: 'Que fait-on si ça sent le brûlé ?',
        choices: {
          a: 'On attend la fin',
          b: 'On sort et on prévient l’adulte',
          c: 'On ouvre la machine',
        },
      },
      {
        prompt: 'Quelle hauteur de couche ?',
        choices: { a: '0,05 mm', b: '1 mm', c: '0,20 mm' },
      },
    ],
    opensTool: true,
    passed: false,
    attempt: null as object | null,
  },
  artifacts: {
    entries: [
      {
        id: '0b6c3c1a-6f1e-4c2a-9a39-6a0f2b9e0001',
        filename: 'plaque.stl',
        size: 1200,
        triangles: 12,
        createdAt: '2026-12-20T10:00:00.000Z',
        uploadedBy: 'Louve',
      },
    ],
    hasMore: false,
  },
}

/** API path of the first FreeCAD sketch lesson. */
export const lessonPath =
  '/paths/freecad/modules/discovery/lessons/first-sketch'

/** Stores a valid Access pass and a fresh device key: the app opens home. */
export function storeSession() {
  secureStore.set(
    'promethee.access',
    JSON.stringify({
      token: accessToken(Math.floor(Date.now() / 1000) + 3600),
      expiresAt: Date.now() + 3600_000,
    }),
  )
  secureStore.set(
    'promethee.device',
    JSON.stringify({ id: device.id, token: deviceToken, issuedAt: Date.now() }),
  )
}
