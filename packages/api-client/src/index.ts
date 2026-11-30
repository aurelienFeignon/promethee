import {
  catalogSchema,
  courseSchema,
  lessonSchema,
  errorSchema,
  infoSchema,
  profileSchema,
  profilesSchema,
} from '@promethee/contracts'
import type { ApiErrorBody, ApiErrorCode, Login } from '@promethee/contracts'

export type { Profile, CourseSummary } from '@promethee/contracts'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status?: number
  readonly params?: ApiErrorBody['error']['params']

  constructor(
    code: ApiErrorCode,
    status?: number,
    params?: ApiErrorBody['error']['params'],
  ) {
    super(code)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.params = params
  }
}

interface ClientOptions {
  baseUrl?: string
  getLanguage: () => string
  getHeaders?: () => HeadersInit
  credentials?: RequestCredentials
}

export function createApiClient(options: ClientOptions) {
  async function request(
    path: string,
    {
      signal,
      method = 'GET',
      payload,
    }: {
      signal?: AbortSignal
      method?: 'GET' | 'POST'
      payload?: Login
    } = {},
  ): Promise<{ body: unknown; status: number }> {
    const headers = new Headers(options.getHeaders?.())
    headers.set('Accept', 'application/json')
    headers.set('Accept-Language', options.getLanguage())
    if (payload) headers.set('Content-Type', 'application/json')
    let response: Response
    try {
      response = await fetch(
        `${options.baseUrl?.replace(/\/$/, '') ?? ''}/api/v1${path}`,
        {
          headers,
          method,
          body: payload ? JSON.stringify(payload) : undefined,
          credentials: options.credentials ?? 'same-origin',
          signal,
        },
      )
    } catch (error) {
      if (signal?.aborted) throw error
      throw new ApiError('NETWORK_ERROR')
    }
    const body: unknown = await response.json().catch(() => undefined)
    if (signal?.aborted) signal.throwIfAborted()
    if (!response.ok) {
      const result = errorSchema.safeParse(body)
      throw new ApiError(
        result.success ? result.data.error.code : 'INVALID_RESPONSE',
        response.status,
        result.success ? result.data.error.params : undefined,
      )
    }
    return { body, status: response.status }
  }

  async function parse<T>(
    pending: ReturnType<typeof request>,
    schema: {
      safeParse: (
        body: unknown,
      ) => { success: true; data: T } | { success: false }
    },
  ) {
    const { body, status } = await pending
    const result = schema.safeParse(body)
    if (!result.success) throw new ApiError('INVALID_RESPONSE', status)
    return result.data
  }

  return {
    getCatalog: (signal?: AbortSignal) =>
      parse(request('/paths', { signal }), catalogSchema),
    getCourse: (course: string, signal?: AbortSignal) =>
      parse(
        request(`/paths/${encodeURIComponent(course)}`, { signal }),
        courseSchema,
      ),
    getLesson: (
      course: string,
      module: string,
      lesson: string,
      signal?: AbortSignal,
    ) =>
      parse(
        request(
          `/paths/${encodeURIComponent(course)}/modules/${encodeURIComponent(module)}/lessons/${encodeURIComponent(lesson)}`,
          { signal },
        ),
        lessonSchema,
      ),
    getInfo: (signal?: AbortSignal) =>
      parse(request('/info', { signal }), infoSchema),
    getProfile: (signal?: AbortSignal) =>
      parse(request('/me', { signal }), profileSchema),
    listProfiles: (signal?: AbortSignal) =>
      parse(request('/users', { signal }), profilesSchema),
    login: (payload: Login) =>
      parse(request('/auth/login', { method: 'POST', payload }), profileSchema),
    async logout() {
      const { status } = await request('/auth/logout', { method: 'POST' })
      if (status !== 204) throw new ApiError('INVALID_RESPONSE', status)
    },
  }
}
