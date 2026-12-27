import {
  accessCookieScript,
  accessExpired,
  accessExpiry,
  readAccessMessage,
} from './access'
import {
  createMobileClient,
  deadline,
  requestTimeoutMs,
  timeoutFetch,
  uploadTimeoutMs,
} from './api'
import { routeOfPath } from './navigation'
import { normalizeServerUrl } from './config'
import { loadState, saveAccess, saveDevice } from './storage'
import {
  accessToken,
  deviceToken,
  info,
  mockApi,
  secureStore,
  server,
} from './test/api'

beforeEach(() => secureStore.clear())

describe('server address', () => {
  it.each([
    [' https://Atelier.Example/ ', 'https://atelier.example'],
    ['https://atelier.example:8443', 'https://atelier.example:8443'],
    ['http://10.0.2.2:5173', 'http://10.0.2.2:5173'],
    ['http://atelier.example', null],
    ['https://atelier', null],
    ['https://atelier.example/path', null],
    ['ftp://atelier.example', null],
    ['', null],
    [undefined, null],
  ])('normalizes %j to %j', (value, expected) => {
    expect(normalizeServerUrl(value)).toBe(expected)
  })
})

describe('Cloudflare Access', () => {
  const token = accessToken(1_900_000_000)

  it('reads the token posted by the workshop page only', () => {
    const data = JSON.stringify({ accessToken: token })
    expect(readAccessMessage(data, server + '/api/v1/info', server)).toEqual({
      token,
    })
    expect(
      readAccessMessage(
        JSON.stringify({ accessToken: null }),
        server + '/api/v1/info',
        server,
      ),
    ).toEqual({ token: null })
    for (const [message, page] of [
      [data, 'https://team.cloudflareaccess.com/login'],
      [data, server + '.evil.example/api/v1/info'],
      ['not json', server + '/'],
      ['null', server],
      [JSON.stringify({ accessToken: 'not a jwt' }), server],
      [JSON.stringify({}), server],
    ] as const)
      expect(readAccessMessage(message, page, server)).toBeUndefined()
  })

  it('posts the cookie from the workshop origin only', () => {
    const post = jest.fn()
    const run = (origin: string, cookie: string) =>
      new Function('window', 'document', accessCookieScript(server))(
        { location: { origin }, ReactNativeWebView: { postMessage: post } },
        { cookie },
      )
    run('https://team.cloudflareaccess.com', `CF_Authorization=${token}`)
    expect(post).not.toHaveBeenCalled()
    run(server, `theme=dark; CF_Authorization=${token}; other=1`)
    run(server, 'theme=dark')
    expect(post.mock.calls).toEqual([
      [JSON.stringify({ accessToken: token })],
      [JSON.stringify({ accessToken: null })],
    ])
  })

  it('plans the next login from the expiry of the token', () => {
    expect(accessExpiry(token)).toBe(1_900_000_000_000)
    expect(accessExpiry('a.b.c')).toBeNull()
    expect(accessExpiry(accessToken('soon' as unknown as number))).toBeNull()
    const pass = { token, expiresAt: 1_900_000_000_000 }
    expect(accessExpired(pass, 1_899_999_000_000)).toBe(false)
    expect(accessExpired(pass, 1_899_999_950_000)).toBe(true)
    expect(accessExpired({ token: null, expiresAt: null }, Date.now())).toBe(
      false,
    )
  })
})

describe('mobile client', () => {
  it('sends the device key and the Access token, never an Origin', async () => {
    const calls = mockApi({ 'GET /info': info })
    const client = createMobileClient(
      server,
      () => 'en',
      () => ({
        accessToken: 'access.jwt.token',
        deviceToken,
      }),
    )
    await client.getInfo()
    expect(calls[0]).toMatchObject({
      url: server + '/api/v1/info',
      headers: {
        authorization: `Bearer ${deviceToken}`,
        'cf-access-token': 'access.jwt.token',
        'accept-language': 'en',
      },
    })
    expect(calls[0]!.headers.origin).toBeUndefined()
    expect(jest.mocked(fetch).mock.calls[0]![1]).toMatchObject({
      credentials: 'include',
    })
  })

  it('omits missing credentials', async () => {
    const calls = mockApi({ 'GET /info': info })
    const client = createMobileClient(
      server,
      () => 'fr',
      () => ({
        accessToken: null,
        deviceToken: null,
      }),
    )
    await client.getInfo()
    expect(calls[0]!.headers.authorization).toBeUndefined()
    expect(calls[0]!.headers['cf-access-token']).toBeUndefined()
  })

  /** A request that never gets its reply, until its signal aborts it. */
  function blockedFetch() {
    const fetch = jest.fn(
      (_input: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) =>
          init!.signal!.addEventListener('abort', () =>
            reject(init!.signal!.reason),
          ),
        ),
    )
    globalThis.fetch = fetch as unknown as typeof globalThis.fetch
    return fetch
  }
  const anonymous = () =>
    createMobileClient(
      server,
      () => 'fr',
      () => ({
        accessToken: null,
        deviceToken: null,
      }),
    )

  it('gives up a blocked request as a network error', async () => {
    blockedFetch()
    const deadline = new AbortController()
    const timeout = jest
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(deadline.signal)
    const request = anonymous().getInfo()
    expect(timeout).toHaveBeenCalledWith(requestTimeoutMs)
    deadline.abort()
    await expect(request).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    timeout.mockRestore()
  })

  it('lets a deadline replace the timeout of a request', async () => {
    const fetch = blockedFetch()
    const expiry = new AbortController()
    const timeout = jest
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(expiry.signal)
    const signal = deadline(uploadTimeoutMs)
    const upload = anonymous().uploadArtifact(
      'plaque.stl',
      { size: 1200 } as Blob,
      { signal },
    )
    expect(timeout).toHaveBeenCalledTimes(1)
    expect(timeout).toHaveBeenCalledWith(uploadTimeoutMs)
    expect(fetch.mock.calls[0]![1]!.signal).toBe(signal)
    expiry.abort()
    await expect(upload).rejects.toMatchObject({ name: 'AbortError' })
    timeout.mockRestore()
  })

  it('still lets the caller abort a request', async () => {
    const fetch = blockedFetch()
    const caller = new AbortController()
    const request = anonymous().getInfo(caller.signal)
    caller.abort()
    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetch.mock.calls[0]![1]!.signal!.aborted).toBe(true)
  })

  it('times a request out for real', async () => {
    blockedFetch()
    await expect(timeoutFetch(10)(server)).rejects.toMatchObject({
      name: 'TimeoutError',
    })
  })
})

describe('secure storage', () => {
  it('keeps the Access pass and the device key', async () => {
    expect(await loadState()).toEqual({
      access: null,
      device: null,
      language: null,
      theme: 'system',
    })
    const device = { id: 'd', token: deviceToken, issuedAt: 1 }
    await saveAccess({ token: null, expiresAt: null })
    await saveDevice(device)
    expect(await loadState()).toMatchObject({
      access: { token: null, expiresAt: null },
      device,
    })
    await saveDevice(null)
    expect((await loadState()).device).toBeNull()
  })

  it('drops corrupted entries', async () => {
    secureStore.set('promethee.access', '{broken')
    secureStore.set('promethee.device', JSON.stringify({ id: 'd', token: 'x' }))
    secureStore.set('promethee.language', 'de')
    secureStore.set('promethee.theme', 'sepia')
    expect(await loadState()).toEqual({
      access: null,
      device: null,
      language: 'fr',
      theme: 'system',
    })
    secureStore.set('promethee.access', '42')
    expect((await loadState()).access).toBeNull()
  })
})

describe('paths of the site opened in the app', () => {
  it('opens a project, a lesson, a slip, the check and the help pages, and nothing else', () => {
    const project = '7c1e0b6a-4d2f-4a1b-9c3e-000000000050'
    expect(routeOfPath(`/projects/${project}`)).toEqual({
      name: 'project',
      projectId: project,
    })
    expect(
      routeOfPath('/paths/freecad/modules/discovery/lessons/first-sketch'),
    ).toEqual({
      name: 'lesson',
      courseSlug: 'freecad',
      moduleSlug: 'discovery',
      lessonSlug: 'first-sketch',
    })
    expect(routeOfPath('/help/ai-and-data')).toEqual({ name: 'aiData' })
    // The other pages of a project, and a path that is not an identifier.
    expect(routeOfPath(`/projects/${project}/materials`)).toBeNull()
    expect(routeOfPath('/projects/new')).toBeNull()
    // The slip of a file and « Vérifier mon schéma » have their screens.
    expect(routeOfPath(`/library/${project}/print`)).toEqual({
      name: 'printSlip',
      artifactId: project,
    })
    expect(routeOfPath('/workshop/circuit')).toEqual({ name: 'circuit' })
    // Anchored: nothing before, after, nor around them.
    expect(routeOfPath(`/library/${project}/print/x`)).toBeNull()
    expect(routeOfPath(`/x/library/${project}/print`)).toBeNull()
    expect(routeOfPath('/library/plaque/print')).toBeNull()
    expect(routeOfPath('/workshop/circuit?x=1')).toBeNull()
    expect(routeOfPath('/workshop/circuit/')).toBeNull()
    // A 3D template stays on the site (ADR 0004, M6).
    expect(routeOfPath('/library/templates/box?width=40')).toBeNull()
    expect(routeOfPath('/library')).toBeNull()
  })
})
