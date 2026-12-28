import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { maxArtifactBytes } from '@promethee/contracts'
import {
  ApiError,
  ConflictError,
  createApiClient,
  errorCode,
  InsufficientStockError,
} from './index'

const id = '00000000-0000-4000-8000-000000000001'
const other = '00000000-0000-4000-8000-000000000002'
const at = '2026-01-02T03:04:05.000Z'
const profile = {
  id,
  username: 'louve',
  displayName: 'Louve',
  role: 'CHILD',
  status: 'ACTIVE',
  operator: false,
  age: 11,
  privileges: ['courses.read'],
}
const artifact = {
  id,
  filename: 'part.stl',
  size: 134,
  triangles: 1,
  createdAt: at,
  uploadedBy: 'Louve',
}
const attached = { ...artifact, attachedAt: at, attachedBy: 'Papa' }
const project = {
  id,
  title: 'Robot',
  description: '',
  createdAt: at,
  createdBy: 'Louve',
}
const task = {
  id: other,
  title: 'Wheels',
  assigneeId: null,
  status: 'TODO',
  version: 1,
}
const item = {
  id,
  name: 'PETG',
  category: 'FILAMENT',
  unit: 'GRAM',
  quantity: 750,
  lowStockThreshold: 200,
  lowStock: false,
  location: null,
  note: null,
  version: 1,
  createdAt: at,
  updatedAt: at,
}
const adjustment = {
  id: other,
  delta: -50,
  quantityAfter: 700,
  reason: 'USE',
  note: null,
  createdAt: at,
  author: null,
}
const material = {
  id: other,
  item,
  quantity: 100,
  note: null,
  version: 1,
  status: 'ok',
  shortage: 0,
}
const materials = { entries: [material] }
const device = {
  id,
  name: 'Pixel',
  createdAt: at,
  lastUsedAt: at,
  current: true,
}
const lesson = '/paths/free%20cad/modules/d%2Fx/lessons/s%3F1'
const invitation = { code: 'ABCD-EFGH', expiresAt: at }
const credential = {
  id,
  provider: 'ANTHROPIC',
  label: 'Atelier',
  createdAt: at,
  verifiedAt: at,
}
const child = {
  id,
  displayName: 'Louve',
  username: 'louve',
  age: 11,
  autonomyAllowed: true,
  guardians: [{ id: other, displayName: 'Papa' }],
  privileges: [
    {
      code: 'courses.read',
      mode: 'AUTONOMOUS',
      grantedAt: at,
      grantedBy: 'Papa',
    },
  ],
  blocks: [{ code: 'inventory.read', by: 'Maman', mine: false }],
}
const journal = {
  entries: [
    {
      id,
      type: 'GRANTED',
      code: 'courses.read',
      mode: 'AUTONOMOUS',
      actor: 'Papa',
      at,
    },
  ],
  hasMore: false,
}

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>

const conversation = {
  id,
  credentialId: other,
  model: 'claude-sonnet-5-6',
  createdAt: at,
  updatedAt: at,
}
const agentMessage = {
  id: other,
  role: 'ASSISTANT',
  content: 'Bonjour',
  status: 'COMPLETE',
  failure: null,
  inputTokens: 3,
  outputTokens: 2,
  toolCalls: [],
  createdAt: at,
}

/** A stream of events, cut into `pieces` at arbitrary places. */
function streamOf(...pieces: string[]) {
  const encoder = new TextEncoder()
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const piece of pieces) controller.enqueue(encoder.encode(piece))
        controller.close()
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  )
}

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    body === undefined
      ? new Response(null, { status })
      : Response.json(body, { status }),
  )
}

function lastRequest() {
  const [url, init] = fetchMock.mock.lastCall!
  return { url, init: init!, headers: new Headers(init!.headers) }
}

const client = (options: Partial<Parameters<typeof createApiClient>[0]> = {}) =>
  createApiClient({ getLanguage: () => 'en', ...options })

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('request', () => {
  it('sends JSON headers, language, custom headers and same-origin credentials', async () => {
    respond(profile)
    await client({ getHeaders: () => ({ 'X-Custom': 'yes' }) }).login({
      email: 'louve@example.com',
      password: 'secret',
    })
    const { url, init, headers } = lastRequest()
    expect(url).toBe('/api/v1/auth/login')
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('same-origin')
    expect(init.body).toBe(
      JSON.stringify({ email: 'louve@example.com', password: 'secret' }),
    )
    expect(headers.get('accept')).toBe('application/json')
    expect(headers.get('accept-language')).toBe('en')
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('x-custom')).toBe('yes')
  })

  it('omits the content type and body without payload and honors options', async () => {
    respond({ name: 'Prométhée', apiVersion: 1 })
    const signal = new AbortController().signal
    await client({
      baseUrl: 'https://example.com/',
      credentials: 'include',
      getLanguage: () => 'fr',
    }).getInfo(signal)
    const { url, init, headers } = lastRequest()
    expect(url).toBe('https://example.com/api/v1/info')
    expect(init).toMatchObject({
      method: 'GET',
      credentials: 'include',
      signal,
    })
    expect(init.body).toBeUndefined()
    expect(headers.has('content-type')).toBe(false)
    expect(headers.get('accept-language')).toBe('fr')
  })

  it('reports the Cloudflare Access login as ACCESS_REQUIRED behind Access', async () => {
    const accessPage = () => {
      const page = new Response('<html></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
      return page
    }
    const behind = client({
      baseUrl: 'https://atelier.example',
      behindAccess: true,
    })
    fetchMock.mockResolvedValueOnce(accessPage())
    await expect(behind.getInfo()).rejects.toMatchObject({
      code: 'ACCESS_REQUIRED',
      status: 200,
    })
    const redirected = Response.json({ ok: true })
    Object.defineProperties(redirected, {
      redirected: { value: true },
      url: { value: 'https://team.cloudflareaccess.com/cdn-cgi/access/login' },
    })
    fetchMock.mockResolvedValueOnce(redirected)
    await expect(behind.getInfo()).rejects.toMatchObject({
      code: 'ACCESS_REQUIRED',
    })
    // Same-origin redirections and API errors keep their meaning.
    const local = Response.json({ name: 'Prométhée', apiVersion: 1 })
    Object.defineProperties(local, {
      redirected: { value: true },
      url: { value: 'https://atelier.example/api/v1/info' },
    })
    fetchMock.mockResolvedValueOnce(local)
    // A server from before the keyring reads as without the assistant.
    await expect(behind.getInfo()).resolves.toEqual({
      name: 'Prométhée',
      apiVersion: 1,
      aiAvailable: false,
    })
    respond({ error: { code: 'UNAUTHENTICATED' } }, 401)
    await expect(behind.getProfile()).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    })
    // Without the option, the web client keeps its previous errors.
    fetchMock.mockResolvedValueOnce(accessPage())
    await expect(client().getInfo()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    })
  })

  it('keeps a base URL without trailing slash unchanged', () => {
    expect(
      client({ baseUrl: 'https://example.com' }).artifactDownloadUrl('a b'),
    ).toBe('https://example.com/api/v1/artifacts/a%20b/download')
    expect(client({ baseUrl: 'https://example.com' }).eventsUrl()).toBe(
      'https://example.com/api/v1/events',
    )
  })

  it('maps fetch failures to NETWORK_ERROR', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    const error = await client()
      .getInfo()
      .catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      name: 'ApiError',
      message: 'NETWORK_ERROR',
      code: 'NETWORK_ERROR',
      status: undefined,
    })
  })

  it('sends the requests through the fetch given, if any', async () => {
    const own = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('late'))
    const error = await client({ fetch: own })
      .getInfo()
      .catch((reason: unknown) => reason)
    expect(own).toHaveBeenCalledOnce()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(error).toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('rethrows the abort reason when the signal was aborted', async () => {
    const controller = new AbortController()
    const abort = new DOMException('aborted', 'AbortError')
    fetchMock.mockImplementationOnce(async () => {
      controller.abort()
      throw abort
    })
    await expect(client().getInfo(controller.signal)).rejects.toBe(abort)
  })

  it('maps body read failures to NETWORK_ERROR unless aborted', async () => {
    const broken = () =>
      ({
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.reject(new TypeError('reset')),
      }) as unknown as Response
    fetchMock.mockResolvedValueOnce(broken())
    await expect(client().getArtifactContent(id)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    })

    const controller = new AbortController()
    const abort = new Error('stopped')
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      arrayBuffer: () => {
        controller.abort()
        return Promise.reject(abort)
      },
    } as unknown as Response)
    await expect(
      client().getArtifactContent(id, controller.signal),
    ).rejects.toBe(abort)
  })

  it('throws the abort reason when aborted after the body was read', async () => {
    const controller = new AbortController()
    const reason = new Error('late abort')
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        controller.abort(reason)
        return { name: 'Prométhée', apiVersion: 1 }
      },
    } as unknown as Response)
    await expect(client().getInfo(controller.signal)).rejects.toBe(reason)
  })

  it('exposes the stable error code, status and params of API errors', async () => {
    respond({ error: { code: 'ATTACHMENT_LIMIT', params: { limit: 50 } } }, 409)
    await expect(
      client().attachProjectArtifact(id, other),
    ).rejects.toMatchObject({
      code: 'ATTACHMENT_LIMIT',
      status: 409,
      params: { limit: 50 },
    })
  })

  it.each([
    ['an unknown error body', { message: 'nope' }],
    ['a non-JSON body', undefined],
  ])('maps %s to INVALID_RESPONSE', async (_name, body) => {
    if (body === undefined)
      fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }))
    else respond(body, 500)
    await expect(client().getProfile()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: body === undefined ? 502 : 500,
      params: undefined,
    })
  })

  it('rejects successful responses that do not match the contract', async () => {
    respond({ ...profile, role: 'OWNER' })
    await expect(client().getProfile()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 200,
    })
  })
})

describe('artifacts', () => {
  it('downloads binary content', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    fetchMock.mockResolvedValueOnce(new Response(bytes))
    const content = await client().getArtifactContent('a/b')
    expect(new Uint8Array(content)).toEqual(bytes)
    const { url, headers } = lastRequest()
    expect(url).toBe('/api/v1/artifacts/a%2Fb/download')
    expect(headers.get('accept')).toBe('application/octet-stream')
  })

  it('rejects a download body that is not binary', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      arrayBuffer: async () => 'text',
    } as unknown as Response)
    await expect(client().getArtifactContent(id)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 200,
    })
  })

  it('parses download errors as JSON', async () => {
    respond({ error: { code: 'NOT_FOUND' } }, 404)
    await expect(client().getArtifactContent(id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })
  })

  it('uploads the raw file with its encoded, trimmed name', async () => {
    respond(artifact, 201)
    const file = new Blob([new Uint8Array(134)])
    await expect(
      client().uploadArtifact('  pièce (1).stl ', file),
    ).resolves.toEqual(artifact)
    const { url, init, headers } = lastRequest()
    expect(url).toBe('/api/v1/artifacts')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(file)
    expect(headers.get('content-type')).toBe('application/octet-stream')
    expect(headers.get('x-artifact-name')).toBe(
      encodeURIComponent('pièce (1).stl'),
    )
  })

  it('uploads the part of a template to its own route', async () => {
    respond(artifact, 201)
    const file = new Blob([new Uint8Array(134)])
    await expect(
      client().uploadArtifact('phone-stand.stl', file, {
        template: 'phone-stand',
      }),
    ).resolves.toEqual(artifact)
    const { url, init, headers } = lastRequest()
    expect(url).toBe('/api/v1/artifacts/templates/phone-stand')
    expect(init.body).toBe(file)
    expect(headers.get('x-artifact-name')).toBe('phone-stand.stl')
    expect(headers.has('x-artifact-template')).toBe(false)
  })

  it('bounds an upload by the signal of the caller', async () => {
    respond(artifact, 201)
    const deadline = new AbortController()
    await client().uploadArtifact('part.stl', new Blob([new Uint8Array(134)]), {
      signal: deadline.signal,
    })
    expect(lastRequest().init.signal).toBe(deadline.signal)
  })

  it.each([
    [
      'too large files',
      'part.stl',
      { size: maxArtifactBytes + 1 } as Blob,
      'ARTIFACT_TOO_LARGE',
    ],
    ['invalid names', '../part.obj', new Blob(['x']), 'INVALID_ARTIFACT'],
  ])('rejects %s before sending', async (_name, filename, file, code) => {
    await expect(client().uploadArtifact(filename, file)).rejects.toMatchObject(
      { code, status: undefined },
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    [1, undefined, '/api/v1/artifacts?page=1'],
    [2, { size: 50 }, '/api/v1/artifacts?page=2&size=50'],
    [3, { mine: true }, '/api/v1/artifacts?page=3&mine=true'],
    [4, { size: 10, mine: false }, '/api/v1/artifacts?page=4&size=10'],
  ])(
    'lists page %i with only the provided filters',
    async (page, filters, url) => {
      respond({ entries: [artifact], hasMore: false })
      await expect(
        client().listArtifacts(page, undefined, filters),
      ).resolves.toEqual({ entries: [artifact], hasMore: false })
      expect(lastRequest().url).toBe(url)
    },
  )
})

describe('no-content operations', () => {
  const operations = [
    ['logout', (api: ReturnType<typeof client>) => api.logout()],
    [
      'detachProjectArtifact',
      (api: ReturnType<typeof client>) => api.detachProjectArtifact(id, other),
    ],
    [
      'deleteInventoryItem',
      (api: ReturnType<typeof client>) => api.deleteInventoryItem('i/1', 2),
    ],
    [
      'revokeDevice',
      (api: ReturnType<typeof client>) => api.revokeDevice('d/1'),
    ],
    [
      'approveAdult',
      (api: ReturnType<typeof client>) => api.approveAdult('a/1'),
    ],
    ['refuseAdult', (api: ReturnType<typeof client>) => api.refuseAdult('a/1')],
    [
      'revokeChildDevice',
      (api: ReturnType<typeof client>) => api.revokeChildDevice('c/1', 'd/2'),
    ],
    [
      'deleteCredential',
      (api: ReturnType<typeof client>) => api.deleteCredential('k/1'),
    ],
    [
      'deleteAgentConversation',
      (api: ReturnType<typeof client>) => api.deleteAgentConversation('c/1'),
    ],
    [
      'stopAgentTurn',
      (api: ReturnType<typeof client>) => api.stopAgentTurn('c/1'),
    ],
    [
      'removeRealization',
      (api: ReturnType<typeof client>) =>
        api.removeRealization('free cad', 'd/x', 's?1'),
    ],
    [
      'checkParentCode',
      (api: ReturnType<typeof client>) => api.checkParentCode('735102'),
    ],
  ] as const

  it.each(operations)('%s resolves on 204', async (_name, call) => {
    respond(undefined, 204)
    await expect(call(client())).resolves.toBeUndefined()
  })

  it.each(operations)('%s rejects other successes', async (_name, call) => {
    respond({}, 200)
    await expect(call(client())).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 200,
    })
  })
})

type Client = ReturnType<typeof client>
const operations: {
  name: string
  call: (api: Client, signal: AbortSignal) => Promise<unknown>
  method: string
  url: string
  payload?: unknown
  response: unknown
  /** What the call resolves to, when it is not the parsed body. */
  result?: unknown
}[] = [
  {
    name: 'getProfilePhoto',
    call: (api, signal) => api.getProfilePhoto(signal),
    method: 'GET',
    url: '/me/photo',
    response: { image: null },
  },
  {
    name: 'setProfilePhoto',
    call: (api) => api.setProfilePhoto(null),
    method: 'POST',
    url: '/me/photo',
    payload: { image: null },
    response: { image: null },
  },
  {
    name: 'getPracticalCandidates',
    call: (api, signal) => api.getPracticalCandidates(signal),
    method: 'GET',
    url: '/skills/first-sketch/practical-reviews',
    response: [
      { id, displayName: 'Louve', reviewedAt: null, masteredAt: null },
    ],
  },
  {
    name: 'confirmPracticalReview',
    call: (api) => api.confirmPracticalReview('a/b', true, 'MASTERY'),
    method: 'POST',
    url: '/skills/first-sketch/practical-reviews/a%2Fb',
    payload: { observed: true, stage: 'MASTERY' },
    response: { reviewedAt: at, masteredAt: at },
  },
  {
    name: 'listProjectArtifacts',
    call: (api, signal) => api.listProjectArtifacts('p/1', signal),
    method: 'GET',
    url: '/projects/p%2F1/artifacts',
    response: { entries: [attached] },
  },
  {
    name: 'attachProjectArtifact',
    call: (api) => api.attachProjectArtifact('p/1', 'a?1'),
    method: 'PUT',
    url: '/projects/p%2F1/artifacts/a%3F1',
    response: attached,
  },
  {
    name: 'getRewards',
    call: (api, signal) => api.getRewards(signal),
    method: 'GET',
    url: '/me/rewards',
    response: { lessons: 0, points: 0, badges: [] },
  },
  {
    name: 'getLearningProgress',
    call: (api, signal) => api.getLearningProgress(signal),
    method: 'GET',
    url: '/me/progress',
    response: {
      courses: [
        {
          slug: 'freecad',
          completedLessons: 1,
          totalLessons: 2,
          status: 'IN_PROGRESS',
          modules: [
            {
              slug: 'discovery',
              completedLessons: 1,
              totalLessons: 2,
              status: 'IN_PROGRESS',
            },
          ],
        },
      ],
    },
  },
  {
    name: 'getLearningResume',
    call: (api, signal) => api.getLearningResume(signal),
    method: 'GET',
    url: '/me/resume',
    response: {
      resume: {
        step: 2,
        course: { slug: 'freecad', title: 'FreeCAD', locale: 'fr' },
        module: { slug: 'discovery', title: 'Découverte', locale: 'fr' },
        lesson: {
          slug: 'first-sketch',
          title: 'Esquisse',
          locale: 'en',
          minutes: 20,
          stepCount: 4,
        },
      },
    },
  },
  {
    name: 'getSkills',
    call: (api, signal) => api.getSkills(signal),
    method: 'GET',
    url: '/me/skills',
    response: [],
  },
  {
    name: 'getLearningHistory',
    call: (api, signal) => api.getLearningHistory(3, signal),
    method: 'GET',
    url: '/me/learning-history?page=3',
    response: { entries: [], hasMore: true },
  },
  {
    name: 'getCatalog',
    call: (api, signal) => api.getCatalog(signal),
    method: 'GET',
    url: '/paths',
    response: [
      {
        slug: 'freecad',
        title: 'FreeCAD',
        summary: 'S',
        locale: 'fr',
        audience: { minAge: 10, maxAge: null },
      },
    ],
  },
  {
    name: 'getCourse',
    call: (api, signal) => api.getCourse('free cad', signal),
    method: 'GET',
    url: '/paths/free%20cad',
    response: {
      slug: 'freecad',
      title: 'FreeCAD',
      summary: 'S',
      locale: 'en',
      audience: null,
      modules: [],
    },
  },
  {
    name: 'getLesson',
    call: (api, signal) => api.getLesson('free cad', 'd/x', 's?1', signal),
    method: 'GET',
    url: lesson,
    response: {
      slug: 'sketch',
      title: 'Sketch',
      locale: 'fr',
      minutes: 20,
      courseSlug: 'freecad',
      moduleSlug: 'discovery',
      summary: 'S',
      steps: [{ title: 'T', instruction: 'I', figure: null }],
    },
  },
  {
    name: 'getLessonCompletion',
    call: (api, signal) =>
      api.getLessonCompletion('free cad', 'd/x', 's?1', signal),
    method: 'GET',
    url: lesson + '/completion',
    response: { completedAt: null },
  },
  {
    name: 'completeLesson',
    call: (api) => api.completeLesson('free cad', 'd/x', 's?1'),
    method: 'POST',
    url: lesson + '/completion',
    response: { completedAt: at },
  },
  {
    name: 'getBookmark',
    call: (api, signal) => api.getBookmark('free cad', 'd/x', 's?1', signal),
    method: 'GET',
    url: lesson + '/bookmark',
    response: { step: null, furthestStep: null },
  },
  {
    name: 'saveBookmark',
    call: (api) => api.saveBookmark('free cad', 'd/x', 's?1', 2),
    method: 'POST',
    url: lesson + '/bookmark',
    payload: { step: 2 },
    response: { step: 2, furthestStep: 3 },
  },
  {
    name: 'getRealization',
    call: (api, signal) => api.getRealization('free cad', 'd/x', 's?1', signal),
    method: 'GET',
    url: lesson + '/realization',
    response: { realization: null },
  },
  {
    name: 'saveRealization',
    call: (api) => api.saveRealization('free cad', 'd/x', 's?1', id),
    method: 'PUT',
    url: lesson + '/realization',
    payload: { artifactId: id },
    response: { realization: { ...artifact, attachedAt: at } },
  },
  {
    name: 'getExercise',
    call: (api, signal) => api.getExercise('free cad', 'd/x', 's?1', signal),
    method: 'GET',
    url: lesson + '/exercise',
    response: null,
  },
  {
    name: 'answerExercise',
    call: (api) => api.answerExercise('free cad', 'd/x', 's?1', 'b'),
    method: 'POST',
    url: lesson + '/exercise',
    payload: { selected: 'b' },
    response: { selected: 'b', correct: false, explanation: 'Because.' },
  },
  {
    name: 'getQuiz',
    call: (api, signal) => api.getQuiz('free cad', 'd/x', 's?1', signal),
    method: 'GET',
    url: lesson + '/quiz',
    response: null,
  },
  {
    name: 'attemptQuiz',
    call: (api) => api.attemptQuiz('free cad', 'd/x', 's?1', ['a', 'b', 'c']),
    method: 'POST',
    url: lesson + '/quiz/attempts',
    payload: { answers: ['a', 'b', 'c'] },
    response: {
      answers: ['a', 'b', 'c'],
      passed: false,
      questions: [
        { correct: true },
        { correct: false, explanation: 'Because.' },
        { correct: true },
      ],
    },
  },
  {
    name: 'listProjects',
    call: (api, signal) => api.listProjects(2, signal),
    method: 'GET',
    url: '/projects?page=2',
    response: { entries: [project], hasMore: false },
  },
  {
    name: 'getProject',
    call: (api, signal) => api.getProject('p/1', signal),
    method: 'GET',
    url: '/projects/p%2F1',
    response: project,
  },
  {
    name: 'createProject',
    call: (api) => api.createProject({ title: 'Robot', description: '' }),
    method: 'POST',
    url: '/projects',
    payload: { title: 'Robot', description: '' },
    response: project,
  },
  {
    name: 'getProjectBoard',
    call: (api, signal) => api.getProjectBoard('p/1', signal),
    method: 'GET',
    url: '/projects/p%2F1/tasks',
    response: { tasks: [task], assignees: [{ id, displayName: 'Louve' }] },
  },
  {
    name: 'createProjectTask',
    call: (api) =>
      api.createProjectTask('p/1', { title: 'Wheels', assigneeId: null }),
    method: 'POST',
    url: '/projects/p%2F1/tasks',
    payload: { title: 'Wheels', assigneeId: null },
    response: task,
  },
  {
    name: 'updateProjectTask',
    call: (api) =>
      api.updateProjectTask('p/1', 't/2', {
        version: 1,
        status: 'DONE',
        assigneeId: id,
      }),
    method: 'PATCH',
    url: '/projects/p%2F1/tasks/t%2F2',
    payload: { version: 1, status: 'DONE', assigneeId: id },
    response: { ...task, status: 'DONE', version: 2, assigneeId: id },
  },
  {
    name: 'listInventory',
    call: (api, signal) => api.listInventory(2, {}, signal),
    method: 'GET',
    url: '/inventory?page=2',
    response: { entries: [item], hasMore: false },
  },
  {
    name: 'listInventory with filters',
    call: (api, signal) =>
      api.listInventory(
        1,
        { category: 'FILAMENT', lowStock: true, search: 'pla' },
        signal,
      ),
    method: 'GET',
    url: '/inventory?page=1&category=FILAMENT&lowStock=true&search=pla',
    response: { entries: [], hasMore: true },
  },
  {
    name: 'listInventory without filters',
    call: (api, signal) =>
      api.listInventory(1, { lowStock: false, search: '' }, signal),
    method: 'GET',
    url: '/inventory?page=1',
    response: { entries: [], hasMore: false },
  },
  {
    name: 'getInventoryItem',
    call: (api, signal) => api.getInventoryItem('i/1', signal),
    method: 'GET',
    url: '/inventory/i%2F1',
    response: item,
  },
  {
    name: 'createInventoryItem',
    call: (api) =>
      api.createInventoryItem({
        name: 'PETG',
        category: 'FILAMENT',
        unit: 'GRAM',
        quantity: 750,
        lowStockThreshold: 200,
        location: null,
        note: null,
      }),
    method: 'POST',
    url: '/inventory',
    payload: {
      name: 'PETG',
      category: 'FILAMENT',
      unit: 'GRAM',
      quantity: 750,
      lowStockThreshold: 200,
      location: null,
      note: null,
    },
    response: item,
  },
  {
    name: 'updateInventoryItem',
    call: (api) =>
      api.updateInventoryItem('i/1', {
        name: 'PETG',
        category: 'FILAMENT',
        lowStockThreshold: null,
        location: null,
        note: null,
        version: 1,
      }),
    method: 'PATCH',
    url: '/inventory/i%2F1',
    payload: {
      name: 'PETG',
      category: 'FILAMENT',
      lowStockThreshold: null,
      location: null,
      note: null,
      version: 1,
    },
    response: { ...item, version: 2 },
  },
  {
    name: 'adjustInventoryItem',
    call: (api) =>
      api.adjustInventoryItem('i/1', {
        version: 1,
        delta: -50,
        reason: 'USE',
        note: null,
      }),
    method: 'POST',
    url: '/inventory/i%2F1/adjustments',
    payload: { version: 1, delta: -50, reason: 'USE', note: null },
    response: { item: { ...item, quantity: 700, version: 2 }, adjustment },
  },
  {
    name: 'listInventoryAdjustments',
    call: (api, signal) => api.listInventoryAdjustments('i/1', 3, signal),
    method: 'GET',
    url: '/inventory/i%2F1/adjustments?page=3',
    response: { entries: [adjustment], hasMore: false },
  },
  {
    name: 'listProjectMaterials',
    call: (api, signal) => api.listProjectMaterials('p/1', signal),
    method: 'GET',
    url: '/projects/p%2F1/materials',
    response: materials,
  },
  {
    name: 'addProjectMaterial',
    call: (api) =>
      api.addProjectMaterial('p/1', { itemId: id, quantity: 100, note: null }),
    method: 'POST',
    url: '/projects/p%2F1/materials',
    payload: { itemId: id, quantity: 100, note: null },
    response: material,
  },
  {
    name: 'updateProjectMaterial',
    call: (api) =>
      api.updateProjectMaterial('p/1', 'm/2', {
        version: 1,
        quantity: 120,
        note: 'Bras',
      }),
    method: 'PATCH',
    url: '/projects/p%2F1/materials/m%2F2',
    payload: { version: 1, quantity: 120, note: 'Bras' },
    response: { ...material, quantity: 120, note: 'Bras', version: 2 },
  },
  {
    name: 'consumeProjectMaterials',
    call: (api) =>
      api.consumeProjectMaterials('p/1', {
        materials: [{ id: other, version: 1, itemVersion: 1 }],
      }),
    method: 'POST',
    url: '/projects/p%2F1/materials/consumption',
    payload: { materials: [{ id: other, version: 1, itemVersion: 1 }] },
    response: materials,
  },
  {
    name: 'getProfile',
    call: (api, signal) => api.getProfile(signal),
    method: 'GET',
    url: '/me',
    response: profile,
  },
  {
    name: 'listProfiles',
    call: (api, signal) => api.listProfiles(signal),
    method: 'GET',
    url: '/users',
    response: [profile],
  },
  {
    name: 'signInDevice',
    call: (api) =>
      api.signInDevice({
        email: 'louve@example.com',
        password: 'secret',
        deviceName: 'Pixel',
      }),
    method: 'POST',
    url: '/auth/devices',
    payload: {
      email: 'louve@example.com',
      password: 'secret',
      deviceName: 'Pixel',
    },
    response: { device, token: 'a'.repeat(64), profile },
  },
  {
    name: 'listDevices',
    call: (api, signal) => api.listDevices(signal),
    method: 'GET',
    url: '/auth/devices',
    response: [device],
  },
  {
    name: 'signUp',
    call: (api) =>
      api.signUp({
        role: 'PARENT',
        email: 'papa@example.com',
        displayName: 'Papa',
        password: 'long enough password',
      }),
    method: 'POST',
    url: '/auth/signup',
    payload: {
      role: 'PARENT',
      email: 'papa@example.com',
      displayName: 'Papa',
      password: 'long enough password',
    },
    response: { status: 'PENDING_APPROVAL' },
    result: null,
  },
  {
    name: 'signUp a child',
    call: (api) =>
      api.signUp({
        role: 'CHILD',
        username: 'louve',
        displayName: 'Louve',
        password: 'long enough password',
        birth: { year: 2015, month: 6 },
      }),
    method: 'POST',
    url: '/auth/signup',
    payload: {
      role: 'CHILD',
      username: 'louve',
      displayName: 'Louve',
      password: 'long enough password',
      birth: { year: 2015, month: 6 },
    },
    response: profile,
  },
  {
    name: 'requestInvitation',
    call: (api) => api.requestInvitation(),
    method: 'POST',
    url: '/me/invitation',
    response: invitation,
  },
  {
    name: 'listPendingAdults',
    call: (api, signal) => api.listPendingAdults(signal),
    method: 'GET',
    url: '/accounts/pending',
    response: [
      {
        id,
        displayName: 'Maman',
        email: 'maman@example.com',
        createdAt: '2026-12-25T10:00:00.000Z',
      },
    ],
  },
  {
    name: 'reconfirm',
    call: (api) => api.reconfirm('secret'),
    method: 'POST',
    url: '/auth/reconfirm',
    payload: { password: 'secret' },
    response: { until: '2026-12-25T10:10:00.000Z' },
  },
  {
    name: 'claimInvitation',
    call: (api) => api.claimInvitation('ABCD-EFGH'),
    method: 'POST',
    url: '/guardianship/claims',
    payload: { code: 'ABCD-EFGH' },
    response: child,
  },
  {
    name: 'listChildren',
    call: (api, signal) => api.listChildren(signal),
    method: 'GET',
    url: '/children',
    response: [child],
  },
  {
    name: 'setChildBirth',
    call: (api) => api.setChildBirth('c/1', { year: 2015, month: 6 }),
    method: 'PUT',
    url: '/children/c%2F1/birth',
    payload: { year: 2015, month: 6 },
    response: child,
  },
  {
    name: 'changePrivileges',
    call: (api) =>
      api.changePrivileges('c/1', {
        grant: [{ code: 'courses.read', mode: 'AUTONOMOUS' }],
        revoke: [],
      }),
    method: 'PATCH',
    url: '/children/c%2F1/privileges',
    payload: {
      grant: [{ code: 'courses.read', mode: 'AUTONOMOUS' }],
      revoke: [],
    },
    response: child,
  },
  {
    name: 'liftPrivilegeBlock',
    call: (api) => api.liftPrivilegeBlock('c/1', 'inventory.read'),
    method: 'DELETE',
    url: '/children/c%2F1/privileges/inventory.read/block',
    response: child,
  },
  {
    name: 'inviteGuardian',
    call: (api) => api.inviteGuardian('c/1'),
    method: 'POST',
    url: '/children/c%2F1/invitations',
    response: invitation,
  },
  {
    name: 'getChildJournal',
    call: (api, signal) => api.getChildJournal('c/1', 2, signal),
    method: 'GET',
    url: '/children/c%2F1/journal?page=2',
    response: journal,
  },
  {
    name: 'listChildDevices',
    call: (api, signal) => api.listChildDevices('c/1', signal),
    method: 'GET',
    url: '/children/c%2F1/devices',
    response: [device],
  },
  {
    name: 'getOversight',
    call: (api, signal) => api.getOversight(signal),
    method: 'GET',
    url: '/me/oversight',
    response: { guardians: [{ displayName: 'Papa' }], privileges: [] },
  },
  {
    name: 'getMyJournal',
    call: (api, signal) => api.getMyJournal(1, signal),
    method: 'GET',
    url: '/me/journal?page=1',
    response: journal,
  },
  {
    name: 'listCredentials',
    call: (api, signal) => api.listCredentials(signal),
    method: 'GET',
    url: '/provider-credentials',
    response: [credential],
  },
  {
    name: 'addCredential',
    call: (api) =>
      api.addCredential({
        provider: 'ANTHROPIC',
        label: 'Atelier',
        apiKey: 'sk-ant-FAKE-client-test-0000000000',
      }),
    method: 'POST',
    url: '/provider-credentials',
    payload: {
      provider: 'ANTHROPIC',
      label: 'Atelier',
      apiKey: 'sk-ant-FAKE-client-test-0000000000',
    },
    response: credential,
  },
  {
    name: 'replaceCredential',
    call: (api) =>
      api.replaceCredential('k/1', {
        label: 'Atelier',
        apiKey: 'sk-ant-FAKE-client-test-1111111111',
      }),
    method: 'PUT',
    url: '/provider-credentials/k%2F1',
    payload: { label: 'Atelier', apiKey: 'sk-ant-FAKE-client-test-1111111111' },
    response: credential,
  },
  {
    name: 'listAgentConversations',
    call: (api, signal) => api.listAgentConversations(signal),
    method: 'GET',
    url: '/agent/conversations',
    response: [{ id, updatedAt: at }],
  },
  {
    name: 'getAgentConversation',
    call: (api, signal) => api.getAgentConversation('c/1', signal),
    method: 'GET',
    url: '/agent/conversations/c%2F1',
    response: { ...conversation, messages: [agentMessage] },
  },
  {
    name: 'createAgentConversation',
    call: (api) =>
      api.createAgentConversation({
        credentialId: id,
        model: 'claude-sonnet-5-6',
      }),
    method: 'POST',
    url: '/agent/conversations',
    payload: { credentialId: id, model: 'claude-sonnet-5-6' },
    response: conversation,
  },
  {
    name: 'getAgentUsage',
    call: (api, signal) => api.getAgentUsage(signal),
    method: 'GET',
    url: '/agent/usage',
    response: { used: 3, limit: 50 },
  },
  {
    name: 'getAgentSettings',
    call: (api, signal) => api.getAgentSettings(signal),
    method: 'GET',
    url: '/settings/agent',
    response: { dailyMessages: 50 },
  },
  {
    name: 'setAgentSettings',
    call: (api) => api.setAgentSettings({ dailyMessages: 20 }),
    method: 'PUT',
    url: '/settings/agent',
    payload: { dailyMessages: 20 },
    response: { dailyMessages: 20 },
  },
  {
    name: 'rotateDeviceKey',
    call: (api) => api.rotateDeviceKey(),
    method: 'POST',
    url: '/auth/devices/current/token',
    response: { device, token: 'b'.repeat(64) },
  },
]

describe('endpoints', () => {
  it.each(operations)(
    '$name sends $method $url and returns the parsed body',
    async ({ call, method, url, payload, response, ...expected }) => {
      respond(response)
      const signal = new AbortController().signal
      await expect(call(client(), signal)).resolves.toEqual(
        'result' in expected ? expected.result : response,
      )
      const { url: sent, init } = lastRequest()
      expect(sent).toBe('/api/v1' + url)
      expect(init.method).toBe(method)
      expect(init.body).toBe(
        payload === undefined ? undefined : JSON.stringify(payload),
      )
      if (method === 'GET') expect(init.signal).toBe(signal)
    },
  )
})

describe('inventory conflicts', () => {
  const adjust = (api: Client) =>
    api.adjustInventoryItem(id, {
      version: 1,
      delta: 1,
      reason: 'PURCHASE',
      note: null,
    })

  it('carries the newer state of the item', async () => {
    const current = { ...item, quantity: 12, version: 4 }
    respond({ error: { code: 'CONFLICT' }, current }, 409)
    const error = await adjust(client()).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ConflictError)
    expect(error).toMatchObject({ code: 'CONFLICT', status: 409, current })
  })

  it('sends the known version with a deletion and returns the newer state', async () => {
    const current = { ...item, version: 3 }
    respond({ error: { code: 'CONFLICT' }, current }, 409)
    const error = await client()
      .deleteInventoryItem('i/1', 2)
      .catch((reason: unknown) => reason)
    expect(lastRequest().url).toBe('/api/v1/inventory/i%2F1?version=2')
    expect(lastRequest().init.method).toBe('DELETE')
    expect(error).toBeInstanceOf(ConflictError)
    expect(error).toMatchObject({ current })
  })

  it('keeps other errors, and a conflict without state, unchanged', async () => {
    respond({ error: { code: 'CONFLICT' } }, 409)
    const conflict = await adjust(client()).catch((reason: unknown) => reason)
    expect(conflict).not.toBeInstanceOf(ConflictError)
    expect(conflict).toMatchObject({ code: 'CONFLICT', status: 409 })
    respond(
      { error: { code: 'INSUFFICIENT_STOCK', params: { quantity: 3 } } },
      400,
    )
    await expect(
      client().updateInventoryItem(id, {
        name: 'PETG',
        category: 'FILAMENT',
        lowStockThreshold: null,
        location: null,
        note: null,
        version: 1,
      }),
    ).rejects.toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      params: { quantity: 3 },
    })
  })
})

describe('bill of materials errors', () => {
  const consume = () =>
    client().consumeProjectMaterials(id, {
      materials: [{ id: other, version: 1, itemVersion: 1 }],
    })

  it('removes a line with its known version and returns the newer line', async () => {
    respond(undefined, 204)
    await client().removeProjectMaterial('p/1', 'm/2', 3)
    expect(lastRequest().url).toBe(
      '/api/v1/projects/p%2F1/materials/m%2F2?version=3',
    )
    expect(lastRequest().init.method).toBe('DELETE')
    const current = { ...material, version: 4 }
    respond({ error: { code: 'CONFLICT' }, current }, 409)
    await expect(
      client().removeProjectMaterial('p/1', 'm/2', 3),
    ).rejects.toMatchObject({ current })
  })

  it('carries the shortages of a refused consumption', async () => {
    const shortage = {
      materialId: other,
      itemId: id,
      name: 'PETG',
      unit: 'GRAM',
      required: 800,
      available: 750,
      shortage: 50,
    }
    respond(
      {
        error: { code: 'INSUFFICIENT_STOCK', params: { count: 1 } },
        shortages: [shortage],
      },
      400,
    )
    const error = await consume().catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(InsufficientStockError)
    expect(error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      status: 400,
      params: { count: 1 },
      shortages: [shortage],
    })
  })

  it('carries the current bill of a stale consumption, and keeps other errors', async () => {
    respond({ error: { code: 'CONFLICT' }, current: materials }, 409)
    const error = await consume().catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ConflictError)
    expect(error).toMatchObject({ current: materials })
    respond({ error: { code: 'INVALID_REQUEST' } }, 400)
    const invalid = await consume().catch((reason: unknown) => reason)
    expect(invalid).not.toBeInstanceOf(InsufficientStockError)
    expect(invalid).toMatchObject({ code: 'INVALID_REQUEST', status: 400 })
  })
})

describe('errorCode', () => {
  it('reads the code of an API error, else INTERNAL_ERROR', () => {
    expect(errorCode(new ApiError('DEVICE_LIMIT', 409))).toBe('DEVICE_LIMIT')
    expect(errorCode(new TypeError('offline'))).toBe('INTERNAL_ERROR')
    expect(errorCode(null)).toBe('INTERNAL_ERROR')
  })
})

describe('sendAgentMessage', () => {
  const start = {
    type: 'start',
    userMessage: { ...agentMessage, id, role: 'USER' },
    assistantMessage: { ...agentMessage, content: '', status: 'STREAMING' },
  }
  const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`

  it('posts the message and reads the events as they come, across pieces', async () => {
    const body =
      frame(start) +
      ': ping\n\n' +
      frame({ type: 'delta', text: 'é…' }) +
      'data: not json\n\n' +
      frame({ type: 'other' }) +
      frame({ type: 'end', message: agentMessage })
    // Cut in the middle of a frame and of a character: between the two
    // bytes of « é ».
    const encoder = new TextEncoder()
    const bytes = encoder.encode(body)
    const cut = encoder.encode(body.slice(0, body.indexOf('é…'))).length + 1
    expect(bytes[cut - 1]).toBe(0xc3)
    expect(bytes[cut]).toBe(0xa9)
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(bytes.slice(0, cut))
            controller.enqueue(bytes.slice(cut))
            controller.close()
          },
        }),
      ),
    )
    const events: unknown[] = []
    await expect(
      client().sendAgentMessage('c/1', 'Bonjour', {
        onEvent: (event) => void events.push(event),
      }),
    ).resolves.toEqual(agentMessage)
    expect(events).toEqual([
      start,
      { type: 'delta', text: 'é…' },
      { type: 'end', message: agentMessage },
    ])
    const { url, init } = lastRequest()
    expect(url).toBe('/api/v1/agent/conversations/c%2F1/messages')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ content: 'Bonjour' }))
    expect(new Headers(init.headers).get('Accept')).toBe('text/event-stream')
  })

  it('reads the stream where the runtime has no TextDecoder (Hermes)', async () => {
    // Removed until the end of the test, as fetch (afterEach).
    vi.stubGlobal('TextDecoder', undefined)
    expect(globalThis.TextDecoder).toBeUndefined()
    const bytes = new TextEncoder().encode(
      frame({ type: 'delta', text: 'é🔥' }) +
        frame({ type: 'end', message: agentMessage }),
    )
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          start(controller) {
            for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
            controller.close()
          },
        }),
      ),
    )
    const events: unknown[] = []
    await expect(
      client().sendAgentMessage('c1', 'x', {
        onEvent: (event) => void events.push(event),
      }),
    ).resolves.toEqual(agentMessage)
    expect(events[0]).toEqual({ type: 'delta', text: 'é🔥' })
  })

  it('sends the context of the panel and reads the tool calls', async () => {
    const projectId = '0b0e4a5e-7d2c-4d5c-9b9a-3f1a2b3c4d5e'
    const tool = {
      type: 'tool',
      id: 'call-1',
      name: 'project_missing',
      status: 'ok',
      missing: {
        projectId,
        lines: [
          {
            name: 'LED',
            unit: 'PIECE',
            required: 2,
            available: 0,
            shortage: 2,
            status: 'short',
          },
        ],
      },
    }
    const final = {
      ...agentMessage,
      toolCalls: [{ name: 'project_missing', status: 'ok', size: 120 }],
    }
    fetchMock.mockResolvedValueOnce(
      streamOf(
        frame(start),
        frame(tool),
        frame({ type: 'end', message: final }),
      ),
    )
    const events: unknown[] = []
    await expect(
      client().sendAgentMessage('c1', 'Il manque quoi ?', {
        context: { kind: 'project', projectId },
        onEvent: (event) => void events.push(event),
      }),
    ).resolves.toEqual(final)
    expect(events[1]).toEqual(tool)
    expect(lastRequest().init.body).toBe(
      JSON.stringify({
        content: 'Il manque quoi ?',
        context: { kind: 'project', projectId },
      }),
    )
  })

  it('returns null when the stream ends before its last event', async () => {
    fetchMock.mockResolvedValueOnce(streamOf(frame(start)))
    await expect(
      client().sendAgentMessage(id, 'x', { onEvent: () => {} }),
    ).resolves.toBeNull()
    const broken = new Response(
      new ReadableStream({
        pull(controller) {
          controller.error(new TypeError('network'))
        },
      }),
    )
    fetchMock.mockResolvedValueOnce(broken)
    await expect(
      client().sendAgentMessage(id, 'x', { onEvent: () => {} }),
    ).resolves.toBeNull()
  })

  it('throws the refusal of the API, the network and Access', async () => {
    respond({ error: { code: 'DAILY_LIMIT', params: { limit: 50 } } }, 429)
    await expect(
      client().sendAgentMessage(id, 'x', { onEvent: () => {} }),
    ).rejects.toMatchObject({
      code: 'DAILY_LIMIT',
      status: 429,
      params: { limit: 50 },
    })
    respond('oops', 500)
    await expect(
      client().sendAgentMessage(id, 'x', { onEvent: () => {} }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    await expect(
      client().sendAgentMessage(id, 'x', { onEvent: () => {} }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    fetchMock.mockResolvedValueOnce(
      new Response('<html>', { headers: { 'Content-Type': 'text/html' } }),
    )
    await expect(
      client({ behindAccess: true }).sendAgentMessage(id, 'x', {
        onEvent: () => {},
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_REQUIRED' })
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }))
    await expect(
      client().sendAgentMessage(id, 'x', { onEvent: () => {} }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('rethrows an abort of the caller', async () => {
    const controller = new AbortController()
    controller.abort()
    fetchMock.mockRejectedValueOnce(new DOMException('aborted', 'AbortError'))
    await expect(
      client().sendAgentMessage(id, 'x', {
        signal: controller.signal,
        onEvent: () => {},
      }),
    ).rejects.toThrow('aborted')
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          pull(own) {
            own.error(new DOMException('aborted', 'AbortError'))
          },
        }),
      ),
    )
    await expect(
      client().sendAgentMessage(id, 'x', {
        signal: controller.signal,
        onEvent: () => {},
      }),
    ).rejects.toThrow('aborted')
  })
})
