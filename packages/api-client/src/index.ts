import {
  catalogSchema,
  artifactSchema,
  artifactFilenameSchema,
  artifactsSchema,
  projectArtifactSchema,
  projectArtifactsSchema,
  realizationSchema,
  maxArtifactBytes,
  skillsSchema,
  practicalReviewSchema,
  practicalCandidatesSchema,
  projectSchema,
  boardSchema,
  taskSchema,
  projectsSchema,
  exerciseSchema,
  exerciseResultSchema,
  historySchema,
  completionSchema,
  rewardsSchema,
  learningProgressSchema,
  learningResumeSchema,
  bookmarkSchema,
  courseSchema,
  lessonSchema,
  errorSchema,
  infoSchema,
  inventoryAdjustmentResultSchema,
  inventoryAdjustmentsSchema,
  inventoryConflictSchema,
  inventoryItemSchema,
  inventoryItemsSchema,
  profileSchema,
  profilePhotoSchema,
  profilesSchema,
} from '@promethee/contracts'
import type {
  ApiErrorBody,
  ApiErrorCode,
  ExerciseChoice,
  InventoryAdjustmentInput,
  InventoryFilters,
  InventoryItem,
  InventoryItemInput,
  InventoryItemUpdate,
  Login,
} from '@promethee/contracts'

import type {
  PracticalStage,
  ProjectInput,
  TaskInput,
  TaskUpdate,
} from '@promethee/contracts'
export type {
  Audience,
  Profile,
  RealtimeEvent,
  CourseSummary,
  Course,
  CourseProgress,
  ProgressStatus,
  ExerciseChoice,
  ProjectTask,
  ProjectArtifact,
  PracticalStage,
  AdjustmentReason,
  InventoryAdjustment,
  InventoryAdjustmentInput,
  InventoryCategory,
  InventoryFilters,
  InventoryItem,
  InventoryItemInput,
  InventoryUnit,
} from '@promethee/contracts'

export {
  adjustmentReasons,
  inventoryCategories,
  inventoryUnits,
  maxInventoryQuantity,
  audienceIncludes,
  maxArtifactPageSize,
  maxProfilePhotoBytes,
  maxProjectArtifacts,
  realtimeEventSchema,
  taskStatuses,
} from '@promethee/contracts'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status?: number
  readonly params?: ApiErrorBody['error']['params']
  /** Whole error body, for the routes that add details to the code. */
  readonly body?: unknown

  constructor(
    code: ApiErrorCode,
    status?: number,
    params?: ApiErrorBody['error']['params'],
    body?: unknown,
  ) {
    super(code)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.params = params
    this.body = body
  }
}

/** 409 of an inventory write: the item changed, `current` is its state. */
export class InventoryConflictError extends ApiError {
  readonly current: InventoryItem

  constructor(current: InventoryItem) {
    super('CONFLICT', 409)
    this.name = 'InventoryConflictError'
    this.current = current
  }
}

interface ClientOptions {
  baseUrl?: string
  getLanguage: () => string
  getHeaders?: () => HeadersInit
  credentials?: RequestCredentials
}

export function createApiClient(options: ClientOptions) {
  const prefix = `${options.baseUrl?.replace(/\/$/, '') ?? ''}/api/v1`
  async function request(
    path: string,
    {
      signal,
      method = 'GET',
      payload,
      upload,
      binary = false,
    }: {
      signal?: AbortSignal
      method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
      payload?: unknown
      upload?: { filename: string; file: Blob }
      binary?: boolean
    } = {},
  ): Promise<{ body: unknown; status: number }> {
    const headers = new Headers(options.getHeaders?.())
    headers.set(
      'Accept',
      binary ? 'application/octet-stream' : 'application/json',
    )
    headers.set('Accept-Language', options.getLanguage())
    if (payload) headers.set('Content-Type', 'application/json')
    if (upload) {
      headers.set('Content-Type', 'application/octet-stream')
      headers.set('X-Artifact-Name', encodeURIComponent(upload.filename))
    }
    let response: Response
    try {
      response = await fetch(`${prefix}${path}`, {
        headers,
        method,
        body: upload?.file ?? (payload ? JSON.stringify(payload) : undefined),
        credentials: options.credentials ?? 'same-origin',
        signal,
      })
    } catch (error) {
      if (signal?.aborted) throw error
      throw new ApiError('NETWORK_ERROR')
    }
    let body: unknown
    try {
      body =
        binary && response.ok
          ? await response.arrayBuffer()
          : await response.json().catch(() => undefined)
    } catch (error) {
      if (signal?.aborted) throw error
      throw new ApiError('NETWORK_ERROR')
    }
    if (signal?.aborted) signal.throwIfAborted()
    if (!response.ok) {
      const result = errorSchema.safeParse(body)
      throw new ApiError(
        result.success ? result.data.error.code : 'INVALID_RESPONSE',
        response.status,
        result.success ? result.data.error.params : undefined,
        body,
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

  /** Turns the 409 of an inventory write into its newer state. */
  async function inventoryWrite<T>(pending: Promise<T>) {
    try {
      return await pending
    } catch (error) {
      const conflict =
        error instanceof ApiError && error.code === 'CONFLICT'
          ? inventoryConflictSchema.safeParse(error.body)
          : undefined
      if (conflict?.success)
        throw new InventoryConflictError(conflict.data.current)
      throw error
    }
  }

  function inventoryPath(item: string) {
    return `/inventory/${encodeURIComponent(item)}`
  }

  async function noContent(pending: ReturnType<typeof request>) {
    const { status } = await pending
    if (status !== 204) throw new ApiError('INVALID_RESPONSE', status)
  }

  function projectArtifactPath(project: string, artifact: string) {
    return `/projects/${encodeURIComponent(project)}/artifacts/${encodeURIComponent(artifact)}`
  }

  function lessonPath(course: string, module: string, lesson: string) {
    return `/paths/${encodeURIComponent(course)}/modules/${encodeURIComponent(module)}/lessons/${encodeURIComponent(lesson)}`
  }

  return {
    getProfilePhoto: (signal?: AbortSignal) =>
      parse(request('/me/photo', { signal }), profilePhotoSchema),
    setProfilePhoto: (image: string | null) =>
      parse(
        request('/me/photo', { method: 'POST', payload: { image } }),
        profilePhotoSchema,
      ),
    getPracticalCandidates: (signal?: AbortSignal) =>
      parse(
        request('/skills/first-sketch/practical-reviews', { signal }),
        practicalCandidatesSchema,
      ),
    confirmPracticalReview: (
      learnerId: string,
      observed: true,
      stage: PracticalStage,
    ) =>
      parse(
        request(
          `/skills/first-sketch/practical-reviews/${encodeURIComponent(learnerId)}`,
          { method: 'POST', payload: { observed, stage } },
        ),
        practicalReviewSchema,
      ),
    listArtifacts: (
      page: number,
      signal?: AbortSignal,
      { size, mine }: { size?: number; mine?: boolean } = {},
    ) => {
      const query = new URLSearchParams({ page: String(page) })
      if (size) query.set('size', String(size))
      if (mine) query.set('mine', 'true')
      return parse(request(`/artifacts?${query}`, { signal }), artifactsSchema)
    },
    listProjectArtifacts: (project: string, signal?: AbortSignal) =>
      parse(
        request(`/projects/${encodeURIComponent(project)}/artifacts`, {
          signal,
        }),
        projectArtifactsSchema,
      ),
    attachProjectArtifact: (project: string, artifact: string) =>
      parse(
        request(projectArtifactPath(project, artifact), { method: 'PUT' }),
        projectArtifactSchema,
      ),
    detachProjectArtifact: (project: string, artifact: string) =>
      noContent(
        request(projectArtifactPath(project, artifact), { method: 'DELETE' }),
      ),
    async uploadArtifact(filename: string, file: Blob) {
      if (file.size > maxArtifactBytes) throw new ApiError('ARTIFACT_TOO_LARGE')
      const name = artifactFilenameSchema.safeParse(filename)
      if (!name.success) throw new ApiError('INVALID_ARTIFACT')
      return parse(
        request('/artifacts', {
          method: 'POST',
          upload: { filename: name.data, file },
        }),
        artifactSchema,
      )
    },
    async getArtifactContent(id: string, signal?: AbortSignal) {
      const { body, status } = await request(
        `/artifacts/${encodeURIComponent(id)}/download`,
        { signal, binary: true },
      )
      if (!(body instanceof ArrayBuffer))
        throw new ApiError('INVALID_RESPONSE', status)
      return body
    },
    artifactDownloadUrl: (id: string) =>
      `${prefix}/artifacts/${encodeURIComponent(id)}/download`,
    /** Server-Sent Events stream of the realtime notices (ADR 0002). */
    eventsUrl: () => `${prefix}/events`,
    getRewards: (signal?: AbortSignal) =>
      parse(request('/me/rewards', { signal }), rewardsSchema),
    getLearningProgress: (signal?: AbortSignal) =>
      parse(request('/me/progress', { signal }), learningProgressSchema),
    getLearningResume: (signal?: AbortSignal) =>
      parse(request('/me/resume', { signal }), learningResumeSchema),
    getSkills: (signal?: AbortSignal) =>
      parse(request('/me/skills', { signal }), skillsSchema),
    getLearningHistory: (page: number, signal?: AbortSignal) =>
      parse(
        request(`/me/learning-history?page=${page}`, { signal }),
        historySchema,
      ),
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
        request(lessonPath(course, module, lesson), { signal }),
        lessonSchema,
      ),
    getLessonCompletion: (
      course: string,
      module: string,
      lesson: string,
      signal?: AbortSignal,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/completion', { signal }),
        completionSchema,
      ),
    completeLesson: (course: string, module: string, lesson: string) =>
      parse(
        request(lessonPath(course, module, lesson) + '/completion', {
          method: 'POST',
        }),
        completionSchema,
      ),
    getBookmark: (
      course: string,
      module: string,
      lesson: string,
      signal?: AbortSignal,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/bookmark', { signal }),
        bookmarkSchema,
      ),
    saveBookmark: (
      course: string,
      module: string,
      lesson: string,
      step: number,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/bookmark', {
          method: 'POST',
          payload: { step },
        }),
        bookmarkSchema,
      ),
    getRealization: (
      course: string,
      module: string,
      lesson: string,
      signal?: AbortSignal,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/realization', {
          signal,
        }),
        realizationSchema,
      ),
    saveRealization: (
      course: string,
      module: string,
      lesson: string,
      artifactId: string,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/realization', {
          method: 'PUT',
          payload: { artifactId },
        }),
        realizationSchema,
      ),
    removeRealization: (course: string, module: string, lesson: string) =>
      noContent(
        request(lessonPath(course, module, lesson) + '/realization', {
          method: 'DELETE',
        }),
      ),
    getExercise: (
      course: string,
      module: string,
      lesson: string,
      signal?: AbortSignal,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/exercise', { signal }),
        exerciseSchema.nullable(),
      ),
    answerExercise: (
      course: string,
      module: string,
      lesson: string,
      selected: ExerciseChoice,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/exercise', {
          method: 'POST',
          payload: { selected },
        }),
        exerciseResultSchema,
      ),
    listProjects: (page: number, signal?: AbortSignal) =>
      parse(request(`/projects?page=${page}`, { signal }), projectsSchema),
    getProject: (id: string, signal?: AbortSignal) =>
      parse(
        request(`/projects/${encodeURIComponent(id)}`, { signal }),
        projectSchema,
      ),
    createProject: (payload: ProjectInput) =>
      parse(request('/projects', { method: 'POST', payload }), projectSchema),
    getProjectBoard: (project: string, signal?: AbortSignal) =>
      parse(
        request(`/projects/${encodeURIComponent(project)}/tasks`, { signal }),
        boardSchema,
      ),
    createProjectTask: (project: string, payload: TaskInput) =>
      parse(
        request(`/projects/${encodeURIComponent(project)}/tasks`, {
          method: 'POST',
          payload,
        }),
        taskSchema,
      ),
    updateProjectTask: (project: string, task: string, payload: TaskUpdate) =>
      parse(
        request(
          `/projects/${encodeURIComponent(project)}/tasks/${encodeURIComponent(task)}`,
          { method: 'PATCH', payload },
        ),
        taskSchema,
      ),
    listInventory: (
      page: number,
      { category, lowStock, search }: InventoryFilters = {},
      signal?: AbortSignal,
    ) => {
      const query = new URLSearchParams({ page: String(page) })
      if (category) query.set('category', category)
      if (lowStock) query.set('lowStock', 'true')
      if (search?.trim()) query.set('search', search.trim())
      return parse(
        request(`/inventory?${query}`, { signal }),
        inventoryItemsSchema,
      )
    },
    getInventoryItem: (item: string, signal?: AbortSignal) =>
      parse(request(inventoryPath(item), { signal }), inventoryItemSchema),
    createInventoryItem: (payload: InventoryItemInput) =>
      parse(
        request('/inventory', { method: 'POST', payload }),
        inventoryItemSchema,
      ),
    updateInventoryItem: (item: string, payload: InventoryItemUpdate) =>
      inventoryWrite(
        parse(
          request(inventoryPath(item), { method: 'PATCH', payload }),
          inventoryItemSchema,
        ),
      ),
    deleteInventoryItem: (item: string, version: number) =>
      inventoryWrite(
        noContent(
          request(`${inventoryPath(item)}?version=${version}`, {
            method: 'DELETE',
          }),
        ),
      ),
    adjustInventoryItem: (item: string, payload: InventoryAdjustmentInput) =>
      inventoryWrite(
        parse(
          request(inventoryPath(item) + '/adjustments', {
            method: 'POST',
            payload,
          }),
          inventoryAdjustmentResultSchema,
        ),
      ),
    listInventoryAdjustments: (
      item: string,
      page: number,
      signal?: AbortSignal,
    ) =>
      parse(
        request(`${inventoryPath(item)}/adjustments?page=${page}`, { signal }),
        inventoryAdjustmentsSchema,
      ),
    getInfo: (signal?: AbortSignal) =>
      parse(request('/info', { signal }), infoSchema),
    getProfile: (signal?: AbortSignal) =>
      parse(request('/me', { signal }), profileSchema),
    listProfiles: (signal?: AbortSignal) =>
      parse(request('/users', { signal }), profilesSchema),
    login: (payload: Login) =>
      parse(request('/auth/login', { method: 'POST', payload }), profileSchema),
    logout: () => noContent(request('/auth/logout', { method: 'POST' })),
  }
}
