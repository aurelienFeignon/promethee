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
  quizSchema,
  quizAttemptSchema,
  historySchema,
  completionSchema,
  rewardsSchema,
  learningProgressSchema,
  learningResumeSchema,
  bookmarkSchema,
  courseSchema,
  deviceKeySchema,
  deviceSignInResultSchema,
  devicesSchema,
  lessonSchema,
  errorSchema,
  infoSchema,
  inventoryAdjustmentResultSchema,
  inventoryAdjustmentsSchema,
  inventoryConflictSchema,
  inventoryItemSchema,
  inventoryItemsSchema,
  billOfMaterialsConflictSchema,
  billOfMaterialsSchema,
  consumptionRefusalSchema,
  projectMaterialConflictSchema,
  projectMaterialSchema,
  profileSchema,
  profilePhotoSchema,
  profilesSchema,
  childSchema,
  childrenSchema,
  invitationSchema,
  journalSchema,
  oversightSchema,
  pendingAdultsSchema,
  reconfirmationSchema,
  signUpRequestSchema,
  providerCredentialSchema,
  providerCredentialsSchema,
  agentConversationDetailSchema,
  agentConversationSchema,
  agentConversationsSchema,
  agentSettingsSchema,
  agentStreamEventSchema,
  agentUsageSchema,
  parentCodeStateSchema,
  planDecisionResultSchema,
  planProposalsSchema,
  printLaunchSchema,
  printLaunchesSchema,
  printSlipSchema,
  circuitCheckSchema,
} from '@promethee/contracts'
import { utf8Decoder } from './utf8.js'
import type {
  PlanDecision,
  AccountPage,
  ApiErrorBody,
  ApiErrorCode,
  ConsumptionInput,
  DeviceSignIn,
  ExerciseChoice,
  QuizAnswers,
  MaterialShortage,
  ProjectMaterialInput,
  ProjectMaterialUpdate,
  InventoryAdjustmentInput,
  InventoryFilters,
  InventoryItemInput,
  InventoryItemUpdate,
  Login,
  BirthMonthInput,
  PrivilegeChanges,
  PrivilegeCode,
  SignUp,
  NewCredential,
  CredentialReplacement,
  AgentContext,
  AgentMessage,
  AgentSettings,
  AgentStreamEvent,
  NewAgentConversation,
  AssistantGrantInput,
} from '@promethee/contracts'

import type {
  CircuitNetlistInput,
  PracticalStage,
  PrintLaunchInput,
  ProjectInput,
  TaskInput,
  TaskUpdate,
} from '@promethee/contracts'
export type {
  MarkdownBlock,
  MarkdownInline,
  AgentPrintNotice,
  AgentCircuitNotice,
  CircuitCheck,
  CircuitIssue,
  CircuitMaterial,
  CircuitNetlist,
  CircuitNetlistInput,
  CircuitPart,
  CircuitPartKind,
  CircuitRefusal,
  AgentProposalNotice,
  AgentTemplateNotice,
  PrintLaunch,
  PrintLaunches,
  PrintLaunchInput,
  PrintQuote,
  PrintSlip,
  PrintSlipSheet,
  PrintLessonNeed,
  GatedAssistantTool,
  AssistantPlan,
  PlanDecision,
  PlanHazard,
  PlanProposal,
  PlanStep,
  TaskLesson,
  TaskMode,
  AssistantGrantInput,
  ChildAssistant,
  OwnAssistant,
  EmergencyNumber,
  ParentCodeState,
  PrivilegeMode,
  AgentContext,
  AgentConversation,
  AgentConversationSummary,
  AgentMissing,
  AgentToolCall,
  AgentToolEvent,
  AgentConversationDetail,
  AgentFailure,
  AgentMessage,
  AgentModel,
  AgentSettings,
  AgentStreamEvent,
  AgentUsage,
  AccountPage,
  AiProvider,
  CredentialReplacement,
  NewCredential,
  ProviderCredential,
  Child,
  Journal,
  PendingAdult,
  PrivilegeChanges,
  PrivilegeCode,
  Role,
  WorkshopFeature,
  Audience,
  Device,
  DeviceKey,
  DeviceSignIn,
  DeviceSignInResult,
  Profile,
  RealtimeEvent,
  CourseSummary,
  Course,
  CourseProgress,
  ProgressStatus,
  ExerciseChoice,
  Quiz,
  QuizAnswers,
  QuizAttempt,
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
  BillOfMaterials,
  MaterialShortage,
  MaterialStatus,
  ProjectMaterial,
} from '@promethee/contracts'

export {
  assistantNotice,
  aiDataSections,
  emergencyByText,
  emergencyConduct,
  emergencyNumbers,
  helpPaths,
  assistantAutonomyAge,
  assistantNoticeVersion,
  maxParentCodeInput,
  childAgentDailyMessages,
  childAssistantCodes,
  childReadCodes,
  maxChildMessageLength,
  parentCodeSchema,
  agentModels,
  allowedAssistantLink,
  parseBlocks,
  parseInline,
  defaultAgentModel,
  maxAgentDailyMessages,
  maxAgentMessageLength,
  accountPages,
  maxCredentialLabelLength,
  maxCredentialsPerAdult,
  maxProviderKeyLength,
  assistantTiers,
  gatedAssistantKeys,
  gatedAssistantTools,
  childAgeRange,
  featureChanges,
  featureState,
  isPrivilegeCode,
  signInIdentifier,
  workshopFeatures,
  workshopPrivilegeCodes,
  adjustmentReasons,
  inventoryCategories,
  inventoryUnits,
  coverable,
  formatQuantity,
  maxAdjustmentNoteLength,
  maxInventoryQuantity,
  maxInventorySearch,
  maxItemLocationLength,
  maxItemNameLength,
  maxItemNoteLength,
  maxMaterialNoteLength,
  maxProjectMaterials,
  parseWholeNumber,
  audienceIncludes,
  choiceIds,
  deviceTokenSchema,
  maxArtifactBytes,
  maxArtifactPageSize,
  maxDeviceNameLength,
  maxEmailLength,
  maxPasswordLength,
  maxProfilePhotoBytes,
  maxProjectArtifacts,
  realtimeEventSchema,
  taskStatuses,
  planHazards,
  buildPlateMillimetres,
  binaryStlTriangles,
  checkStlMesh,
  crossedAgeBounds,
  defaultValues,
  onStep,
  openscadAssetPath,
  openscadDefines,
  openscadVersion,
  isTextParameter,
  maxOpenscadTextLength,
  numberParameters,
  openscadTextCharacters,
  templateFontFile,
  templateIssues,
  templatePath,
  templateSafetyPlaces,
  templateSourceSchema,
  templateValuesSchema,
  printChecklistMoments,
  lessonPath,
  printLessonPaths,
  quizQuestionCount,
  printSettingIds,
  printSlipLessons,
  printSlipPath,
  printSlipSheetSchema,
  circuitBuilds,
  circuitCells,
  circuitCheckPath,
  circuitDisclaimer,
  circuitLessonPaths,
  circuitMinAge,
  circuitNetlistSchema,
  circuitPartIdPattern,
  circuitPartKinds,
  circuitPinPattern,
  circuitPins,
  circuitRefusalText,
  circuitSimulators,
  circuitStopConduct,
  ledColors,
  ledCurrentLimitMa,
  maxCircuitLabel,
  maxCircuitNets,
  maxCircuitNote,
  maxCircuitParts,
  maxHolderCells,
  maxNetPins,
  pinsOf,
} from '@promethee/contracts'
export type {
  Localized,
  MeshCheck,
  MeshKernel,
  TemplateIssue,
  TemplateNumberParameter,
  TemplateParameter,
  TemplateTextParameter,
  TemplateSource,
  TemplateValues,
} from '@promethee/contracts'

export * from './agent-turn.js'
export * from './plan-proposals.js'
export * from './circuit-form.js'
export * from './sheet-text.js'
export * from './quiz-texts.js'

/** The server's description (`GET /info`), shared by every account. */
export const infoKey = ['info'] as const

/**
 * The page of the provider keys on the site: a key is typed there only,
 * never in the app (ADR 0004 amended, ADR 0006 « Précisions de T2 »).
 */
export const credentialsPath = '/account/assistant'

/**
 * The account pages of the site. The app sends a parent to « Famille et
 * droits » there: the child's assistant opens and its conversations are
 * read on the site only (ADR 0006, T5).
 */
export const accountPaths: Record<AccountPage, string> = {
  family: '/account/family',
  approvals: '/account/approvals',
  transparency: '/account/transparency',
}

/** Query keys shared by the site and the app, per signed-in adult. */
export const childrenKey = (userId: string) => ['children', userId] as const
/** Provider keys of a signed-in adult (ADR 0006). */
export const credentialsKey = (userId: string) =>
  ['provider-credentials', userId] as const
/** Conversations of a signed-in adult with the assistant (ADR 0006). */
export const agentConversationsKey = (userId: string) =>
  ['agent-conversations', userId] as const
export const agentConversationKey = (userId: string, id: string) =>
  ['agent-conversation', userId, id] as const
export const agentSettingsKey = (userId: string) =>
  ['agent-settings', userId] as const
export const agentUsageKey = (userId: string) =>
  ['agent-usage', userId] as const
/** Whether the signed-in adult set its parent code (T5). */
export const parentCodeKey = (userId: string) =>
  ['parent-code', userId] as const
/** A child's conversations, read by a guardian (T5). */
export const childConversationsKey = (userId: string, childId: string) =>
  ['child-conversations', userId, childId] as const
export const childConversationKey = (
  userId: string,
  childId: string,
  id: string,
) => ['child-conversation', userId, childId, id] as const
/** Journal of a child; a child reading its own passes its id twice. */
export const journalKey = (userId: string, childId: string) =>
  ['privilege-journal', userId, childId] as const
/** The print slip of a library file (T8), as one account sees it. */
export const printSlipKey = (userId: string, artifactId: string) =>
  ['print-slip', userId, artifactId] as const
/** Prints started for a child (T8); a child passes its id twice. */
export const printLaunchesKey = (userId: string, childId: string) =>
  ['print-launches', userId, childId] as const

/** A refusal or a failure of an assistant client, as a translation key. */
export type Problem = { code: string; params?: Record<string, unknown> }

/** The problem told by an error of the client, in the `errors` namespace. */
export const problemOf = (error: unknown): Problem => ({
  code: `errors:${errorCode(error)}`,
  params: error instanceof ApiError ? error.params : undefined,
})

/**
 * The problem told to a child by its assistant (ADR 0006, T5), in the
 * `assistant` namespace when its own words exist: a missing key is its
 * adult's to fix, and a session the API ended (after an escalation for
 * one) tells it is not its fault.
 */
export function childProblemOf(error: unknown): Problem {
  const code = errorCode(error)
  if (code === 'CREDENTIAL_MISSING') return { code: 'childCredentialMissing' }
  if (code === 'SESSION_CLOSED') return { code: 'childSessionEnded' }
  return problemOf(error)
}

/** Error code of a failed request, INTERNAL_ERROR when it is unexpected. */
export function errorCode(error: unknown): ApiErrorCode {
  return error instanceof ApiError ? error.code : 'INTERNAL_ERROR'
}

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

/**
 * The lesson page a `LESSON_REQUIRED` of a tool links to (print slip, check
 * of a diagram), only when it is one of `knownPaths`: a path sent by the
 * API is never opened unchecked. Undefined for any other error.
 */
export function requiredLessonPath<Path extends string>(
  error: unknown,
  knownPaths: readonly Path[],
): Path | undefined {
  if (!(error instanceof ApiError) || error.code !== 'LESSON_REQUIRED') return
  const path = error.params?.path
  return knownPaths.find((known) => known === path)
}

/**
 * 409 of a versioned write: the resource changed, `current` is its newer
 * state, already checked against the route's conflict schema.
 */
export class ConflictError<T = unknown> extends ApiError {
  readonly current: T

  constructor(current: T) {
    super('CONFLICT', 409)
    this.name = 'ConflictError'
    this.current = current
  }
}

/**
 * 400 of a consumption refused as a whole: `shortages` lists the lines the
 * stock does not cover.
 */
export class InsufficientStockError extends ApiError {
  readonly shortages: MaterialShortage[]

  constructor(shortages: MaterialShortage[]) {
    super('INSUFFICIENT_STOCK', 400, { count: shortages.length })
    this.name = 'InsufficientStockError'
    this.shortages = shortages
  }
}

type Schema<T> = {
  safeParse: (body: unknown) => { success: true; data: T } | { success: false }
}

interface ClientOptions {
  baseUrl?: string
  getLanguage: () => string
  /** Extra headers of each request, such as a device key (mobile). */
  getHeaders?: () => HeadersInit
  credentials?: RequestCredentials
  /**
   * The API sits behind Cloudflare Access (mobile): a reply that is not
   * the API's, an HTML page or a redirection elsewhere, means the Access
   * token is missing or expired and throws ACCESS_REQUIRED.
   */
  behindAccess?: boolean
  /**
   * Fetch of the requests, the global one by default. The mobile app wraps
   * it with a network timeout; a rejection becomes NETWORK_ERROR.
   */
  fetch?: typeof fetch
}

/** Scheme and host of an absolute URL; React Native has no full URL API. */
function originOf(url: string) {
  return /^https?:\/\/[^/?#]+/i.exec(url)?.[0].toLowerCase()
}

/** The reply comes from the Access login and not from the API. */
function isAccessChallenge(response: Response, prefix: string) {
  const type = response.headers.get('Content-Type') ?? ''
  return (
    type.startsWith('text/html') ||
    (response.redirected && originOf(response.url) !== originOf(prefix))
  )
}

export function createApiClient(options: ClientOptions) {
  const prefix = `${options.baseUrl?.replace(/\/$/, '') ?? ''}/api/v1`
  /**
   * One call of the API: its headers, the network error and the Access
   * challenge told apart. The body is left to the caller.
   */
  async function fetchApi(
    path: string,
    {
      signal,
      method = 'GET',
      accept,
      body,
      contentType,
      artifactName,
    }: {
      signal?: AbortSignal
      method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
      accept: string
      body?: BodyInit
      contentType?: string
      artifactName?: string
    },
  ) {
    const headers = new Headers(options.getHeaders?.())
    headers.set('Accept', accept)
    headers.set('Accept-Language', options.getLanguage())
    if (contentType) headers.set('Content-Type', contentType)
    if (artifactName)
      headers.set('X-Artifact-Name', encodeURIComponent(artifactName))
    let response: Response
    try {
      response = await (options.fetch ?? fetch)(`${prefix}${path}`, {
        headers,
        method,
        body,
        credentials: options.credentials ?? 'same-origin',
        signal,
      })
    } catch (error) {
      if (signal?.aborted) throw error
      throw new ApiError('NETWORK_ERROR')
    }
    if (options.behindAccess && isAccessChallenge(response, prefix))
      throw new ApiError('ACCESS_REQUIRED', response.status)
    return response
  }

  /** The error of a refused call, from its body when it is one. */
  function apiErrorOf(status: number, body: unknown) {
    const result = errorSchema.safeParse(body)
    return new ApiError(
      result.success ? result.data.error.code : 'INVALID_RESPONSE',
      status,
      result.success ? result.data.error.params : undefined,
    )
  }

  async function request(
    path: string,
    {
      signal,
      method = 'GET',
      payload,
      upload,
      binary = false,
      conflict,
      refusal,
    }: {
      signal?: AbortSignal
      method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
      payload?: unknown
      upload?: { filename: string; file: Blob }
      binary?: boolean
      /** 409 body of a versioned write, carrying the newer state. */
      conflict?: Schema<{ current: unknown }>
      /** 400 body of a refused consumption, carrying the shortages. */
      refusal?: Schema<{ shortages: MaterialShortage[] }>
    } = {},
  ): Promise<{ body: unknown; status: number }> {
    const response = await fetchApi(path, {
      signal,
      method,
      accept: binary ? 'application/octet-stream' : 'application/json',
      body: upload?.file ?? (payload ? JSON.stringify(payload) : undefined),
      contentType: upload
        ? 'application/octet-stream'
        : payload
          ? 'application/json'
          : undefined,
      artifactName: upload?.filename,
    })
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
      const newer = response.status === 409 && conflict?.safeParse(body)
      if (newer && newer.success) throw new ConflictError(newer.data.current)
      const refused = response.status === 400 && refusal?.safeParse(body)
      if (refused && refused.success)
        throw new InsufficientStockError(refused.data.shortages)
      throw apiErrorOf(response.status, body)
    }
    return { body, status: response.status }
  }

  async function parse<T>(
    pending: ReturnType<typeof request>,
    schema: Schema<T>,
  ) {
    const { body, status } = await pending
    const result = schema.safeParse(body)
    if (!result.success) throw new ApiError('INVALID_RESPONSE', status)
    return result.data
  }

  function inventoryPath(item: string) {
    return `/inventory/${encodeURIComponent(item)}`
  }

  async function noContent(pending: ReturnType<typeof request>) {
    const { status } = await pending
    if (status !== 204) throw new ApiError('INVALID_RESPONSE', status)
  }

  function materialsPath(project: string, material?: string) {
    const path = `/projects/${encodeURIComponent(project)}/materials`
    return material ? `${path}/${encodeURIComponent(material)}` : path
  }

  function projectArtifactPath(project: string, artifact: string) {
    return `/projects/${encodeURIComponent(project)}/artifacts/${encodeURIComponent(artifact)}`
  }

  function childPath(child: string) {
    return `/children/${encodeURIComponent(child)}`
  }

  function agentPath(conversation: string) {
    return `/agent/conversations/${encodeURIComponent(conversation)}`
  }

  /**
   * Sends a message and reads the stream of its turn (a POST, hence a
   * reader and not EventSource). Each event goes to `onEvent` as it
   * comes; the final assistant message is returned, or null when the
   * stream was cut before its end: the conversation is then read again.
   */
  async function sendAgentMessage(
    conversation: string,
    content: string,
    {
      signal,
      onEvent,
      context,
    }: {
      signal?: AbortSignal
      onEvent: (event: AgentStreamEvent) => void
      /** The lesson or the project the panel was opened on. */
      context?: AgentContext
    },
  ): Promise<AgentMessage | null> {
    const response = await fetchApi(`${agentPath(conversation)}/messages`, {
      signal,
      method: 'POST',
      accept: 'text/event-stream',
      body: JSON.stringify(context ? { content, context } : { content }),
      contentType: 'application/json',
    })
    if (!response.ok)
      throw apiErrorOf(
        response.status,
        await response.json().catch(() => undefined),
      )
    if (!response.body) throw new ApiError('INVALID_RESPONSE', response.status)
    const reader = response.body.getReader()
    const decode = utf8Decoder()
    let buffer = ''
    let final: AgentMessage | null = null
    const frame = (block: string) => {
      const data = block
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n')
      if (!data) return
      let parsed: unknown
      try {
        parsed = JSON.parse(data)
      } catch {
        return
      }
      const event = agentStreamEventSchema.safeParse(parsed)
      if (!event.success) return
      if (event.data.type === 'end') final = event.data.message
      onEvent(event.data)
    }
    try {
      for (;;) {
        const { done, value } = await reader.read()
        buffer += decode(value, !done)
        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() ?? ''
        blocks.forEach(frame)
        if (done) break
      }
    } catch (error) {
      if (signal?.aborted) throw error
      // The stream was cut: the text received so far is stored.
      return null
    }
    return final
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
    /**
     * `signal` may bound the upload, which takes longer than a read. The
     * part of a reviewed `template` (T7) goes to its own route: the API
     * checks its mesh again, manifold and inside the plate.
     */
    async uploadArtifact(
      filename: string,
      file: Blob,
      { signal, template }: { signal?: AbortSignal; template?: string } = {},
    ) {
      if (file.size > maxArtifactBytes) throw new ApiError('ARTIFACT_TOO_LARGE')
      const name = artifactFilenameSchema.safeParse(filename)
      if (!name.success) throw new ApiError('INVALID_ARTIFACT')
      return parse(
        request(
          template
            ? `/artifacts/templates/${encodeURIComponent(template)}`
            : '/artifacts',
          { method: 'POST', upload: { filename: name.data, file }, signal },
        ),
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
    /**
     * The print slip of a file (T8): the API checks the file again. It
     * starts nothing: Prométhée sends nothing to the printer.
     */
    /**
     * The check of a diagram the child describes (T9): the API reads the
     * JSON and runs nothing. It checked the diagram, not the build.
     */
    checkCircuit: (payload: CircuitNetlistInput) =>
      parse(
        request('/circuits/check', { method: 'POST', payload }),
        circuitCheckSchema,
      ),
    getPrintSlip: (id: string, signal?: AbortSignal) =>
      parse(
        request(`/artifacts/${encodeURIComponent(id)}/print-slip`, { signal }),
        printSlipSchema,
      ),
    /**
     * The adult says it started the print: its parent code on a child's
     * account, a tick and the child on its own.
     */
    recordPrintLaunch: (id: string, payload: PrintLaunchInput) =>
      parse(
        request(`/artifacts/${encodeURIComponent(id)}/print-launches`, {
          method: 'POST',
          payload,
        }),
        printLaunchSchema,
      ),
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
    /** The quiz of a lesson, and whether it opens a tool; null without one. */
    getQuiz: (
      course: string,
      module: string,
      lesson: string,
      signal?: AbortSignal,
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/quiz', { signal }),
        quizSchema.nullable(),
      ),
    /** Sends an attempt; the API corrects it. */
    attemptQuiz: (
      course: string,
      module: string,
      lesson: string,
      answers: QuizAnswers['answers'],
    ) =>
      parse(
        request(lessonPath(course, module, lesson) + '/quiz/attempts', {
          method: 'POST',
          payload: { answers },
        }),
        quizAttemptSchema,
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
    /** The card « À valider » of a project (ADR 0006, T6). */
    listPlanProposals: (project: string, signal?: AbortSignal) =>
      parse(
        request(`/projects/${encodeURIComponent(project)}/proposals`, {
          signal,
        }),
        planProposalsSchema,
      ),
    /** Decides every step of a proposal at once; 409 once the board moved. */
    decidePlanProposal: (
      project: string,
      proposal: string,
      payload: PlanDecision,
    ) =>
      parse(
        request(
          `/projects/${encodeURIComponent(project)}/proposals/${encodeURIComponent(proposal)}/decision`,
          { method: 'POST', payload },
        ),
        planDecisionResultSchema,
      ),
    listInventory: (
      page: number,
      { category, lowStock, search }: InventoryFilters = {},
      signal?: AbortSignal,
    ) => {
      const query = new URLSearchParams({ page: String(page) })
      if (category) query.set('category', category)
      if (lowStock) query.set('lowStock', 'true')
      if (search) query.set('search', search)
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
    /** Throws ConflictError<InventoryItem> when the version is stale. */
    updateInventoryItem: (item: string, payload: InventoryItemUpdate) =>
      parse(
        request(inventoryPath(item), {
          method: 'PATCH',
          payload,
          conflict: inventoryConflictSchema,
        }),
        inventoryItemSchema,
      ),
    /** Throws ConflictError<InventoryItem> when the version is stale. */
    deleteInventoryItem: (item: string, version: number) =>
      noContent(
        request(`${inventoryPath(item)}?version=${version}`, {
          method: 'DELETE',
          conflict: inventoryConflictSchema,
        }),
      ),
    /** Throws ConflictError<InventoryItem> when the version is stale. */
    adjustInventoryItem: (item: string, payload: InventoryAdjustmentInput) =>
      parse(
        request(inventoryPath(item) + '/adjustments', {
          method: 'POST',
          payload,
          conflict: inventoryConflictSchema,
        }),
        inventoryAdjustmentResultSchema,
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
    listProjectMaterials: (project: string, signal?: AbortSignal) =>
      parse(request(materialsPath(project), { signal }), billOfMaterialsSchema),
    /** Throws ConflictError<ProjectMaterial> when the item is already listed. */
    addProjectMaterial: (project: string, payload: ProjectMaterialInput) =>
      parse(
        request(materialsPath(project), {
          method: 'POST',
          payload,
          conflict: projectMaterialConflictSchema,
        }),
        projectMaterialSchema,
      ),
    /** Throws ConflictError<ProjectMaterial> when the version is stale. */
    updateProjectMaterial: (
      project: string,
      material: string,
      payload: ProjectMaterialUpdate,
    ) =>
      parse(
        request(materialsPath(project, material), {
          method: 'PATCH',
          payload,
          conflict: projectMaterialConflictSchema,
        }),
        projectMaterialSchema,
      ),
    /** Throws ConflictError<ProjectMaterial> when the version is stale. */
    removeProjectMaterial: (
      project: string,
      material: string,
      version: number,
    ) =>
      noContent(
        request(`${materialsPath(project, material)}?version=${version}`, {
          method: 'DELETE',
          conflict: projectMaterialConflictSchema,
        }),
      ),
    /**
     * Throws ConflictError<BillOfMaterials> when a version is stale and
     * InsufficientStockError when the stock does not cover a line.
     */
    consumeProjectMaterials: (project: string, payload: ConsumptionInput) =>
      parse(
        request(materialsPath(project) + '/consumption', {
          method: 'POST',
          payload,
          conflict: billOfMaterialsConflictSchema,
          refusal: consumptionRefusalSchema,
        }),
        billOfMaterialsSchema,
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
    /** Signs a mobile device in; the key is in this reply only. */
    signInDevice: (payload: DeviceSignIn) =>
      parse(
        request('/auth/devices', { method: 'POST', payload }),
        deviceSignInResultSchema,
      ),
    listDevices: (signal?: AbortSignal) =>
      parse(request('/auth/devices', { signal }), devicesSchema),
    revokeDevice: (id: string) =>
      noContent(
        request(`/auth/devices/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        }),
      ),
    /** Public sign-up; the session opens on the pending account. */
    /**
     * Signs a child up and opens its session; an adult's request answers
     * null, with no session until the operator approves it.
     */
    signUp: async (payload: SignUp) =>
      payload.role === 'PARENT'
        ? (await parse(
            request('/auth/signup', { method: 'POST', payload }),
            signUpRequestSchema,
          ),
          null)
        : parse(
            request('/auth/signup', { method: 'POST', payload }),
            profileSchema,
          ),
    /** New invitation code of a child waiting to be claimed. */
    requestInvitation: () =>
      parse(request('/me/invitation', { method: 'POST' }), invitationSchema),
    listPendingAdults: (signal?: AbortSignal) =>
      parse(request('/accounts/pending', { signal }), pendingAdultsSchema),
    approveAdult: (id: string) =>
      noContent(
        request(`/accounts/${encodeURIComponent(id)}/approval`, {
          method: 'POST',
        }),
      ),
    refuseAdult: (id: string) =>
      noContent(
        request(`/accounts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      ),
    /** The adult's password again: granting is open for 10 minutes. */
    reconfirm: (password: string) =>
      parse(
        request('/auth/reconfirm', { method: 'POST', payload: { password } }),
        reconfirmationSchema,
      ),
    claimInvitation: (code: string) =>
      parse(
        request('/guardianship/claims', { method: 'POST', payload: { code } }),
        childSchema,
      ),
    listChildren: (signal?: AbortSignal) =>
      parse(request('/children', { signal }), childrenSchema),
    setChildBirth: (child: string, birth: BirthMonthInput) =>
      parse(
        request(`${childPath(child)}/birth`, { method: 'PUT', payload: birth }),
        childSchema,
      ),
    changePrivileges: (child: string, changes: PrivilegeChanges) =>
      parse(
        request(`${childPath(child)}/privileges`, {
          method: 'PATCH',
          payload: changes,
        }),
        childSchema,
      ),
    liftPrivilegeBlock: (child: string, code: PrivilegeCode) =>
      parse(
        request(
          `${childPath(child)}/privileges/${encodeURIComponent(code)}/block`,
          { method: 'DELETE' },
        ),
        childSchema,
      ),
    inviteGuardian: (child: string) =>
      parse(
        request(`${childPath(child)}/invitations`, { method: 'POST' }),
        invitationSchema,
      ),
    getChildJournal: (child: string, page: number, signal?: AbortSignal) =>
      parse(
        request(`${childPath(child)}/journal?page=${page}`, { signal }),
        journalSchema,
      ),
    getChildPrintLaunches: (
      child: string,
      page: number,
      signal?: AbortSignal,
    ) =>
      parse(
        request(`${childPath(child)}/print-launches?page=${page}`, { signal }),
        printLaunchesSchema,
      ),
    listChildDevices: (child: string, signal?: AbortSignal) =>
      parse(request(`${childPath(child)}/devices`, { signal }), devicesSchema),
    revokeChildDevice: (child: string, id: string) =>
      noContent(
        request(`${childPath(child)}/devices/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        }),
      ),
    /**
     * Opens the assistant to a child with one of the adult's keys, its
     * consent to the notice; asks for a reconfirmation (T5).
     */
    grantAssistant: (child: string, payload: AssistantGrantInput) =>
      parse(
        request(`${childPath(child)}/assistant`, { method: 'PUT', payload }),
        childSchema,
      ),
    listChildConversations: (child: string, signal?: AbortSignal) =>
      parse(
        request(`${childPath(child)}/agent/conversations`, { signal }),
        agentConversationsSchema,
      ),
    getChildConversation: (child: string, id: string, signal?: AbortSignal) =>
      parse(
        request(
          `${childPath(child)}/agent/conversations/${encodeURIComponent(id)}`,
          { signal },
        ),
        agentConversationDetailSchema,
      ),
    deleteChildConversation: (child: string, id: string) =>
      noContent(
        request(
          `${childPath(child)}/agent/conversations/${encodeURIComponent(id)}`,
          { method: 'DELETE' },
        ),
      ),
    /** The adult's parent code: whether it is set, never the code. */
    getParentCode: (signal?: AbortSignal) =>
      parse(request('/me/parent-code', { signal }), parentCodeStateSchema),
    /** Sets or replaces the parent code; asks for a reconfirmation. */
    setParentCode: (code: string) =>
      parse(
        request('/me/parent-code', { method: 'PUT', payload: { code } }),
        parentCodeStateSchema,
      ),
    /**
     * The child's adult confirms a template past its age bounds with its
     * parent code (T7); the attempts count as for a session.
     */
    checkParentCode: (code: string) =>
      noContent(
        request('/me/parent-code/check', {
          method: 'POST',
          payload: { code },
        }),
      ),
    /** The child's own agreement to the notice of its assistant. */
    assentAssistant: (noticeVersion: string) =>
      noContent(
        request('/me/assistant/assent', {
          method: 'POST',
          payload: { noticeVersion },
        }),
      ),
    /** « What your parents see »: the child's own privileges. */
    getOversight: (signal?: AbortSignal) =>
      parse(request('/me/oversight', { signal }), oversightSchema),
    getMyJournal: (page: number, signal?: AbortSignal) =>
      parse(request(`/me/journal?page=${page}`, { signal }), journalSchema),
    getMyPrintLaunches: (page: number, signal?: AbortSignal) =>
      parse(
        request(`/me/print-launches?page=${page}`, { signal }),
        printLaunchesSchema,
      ),
    /** The adult's provider keys: metadata only, never the key. */
    listCredentials: (signal?: AbortSignal) =>
      parse(
        request('/provider-credentials', { signal }),
        providerCredentialsSchema,
      ),
    /** Checked with the provider, then stored; asks for a reconfirmation. */
    addCredential: (payload: NewCredential) =>
      parse(
        request('/provider-credentials', { method: 'POST', payload }),
        providerCredentialSchema,
      ),
    replaceCredential: (id: string, payload: CredentialReplacement) =>
      parse(
        request(`/provider-credentials/${encodeURIComponent(id)}`, {
          method: 'PUT',
          payload,
        }),
        providerCredentialSchema,
      ),
    deleteCredential: (id: string) =>
      noContent(
        request(`/provider-credentials/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        }),
      ),
    listAgentConversations: (signal?: AbortSignal) =>
      parse(
        request('/agent/conversations', { signal }),
        agentConversationsSchema,
      ),
    getAgentConversation: (id: string, signal?: AbortSignal) =>
      parse(request(agentPath(id), { signal }), agentConversationDetailSchema),
    createAgentConversation: (payload: NewAgentConversation) =>
      parse(
        request('/agent/conversations', { method: 'POST', payload }),
        agentConversationSchema,
      ),
    deleteAgentConversation: (id: string) =>
      noContent(request(agentPath(id), { method: 'DELETE' })),
    /** Stops the turn under way at the provider. */
    stopAgentTurn: (id: string) =>
      noContent(request(`${agentPath(id)}/stop`, { method: 'POST' })),
    getAgentUsage: (signal?: AbortSignal) =>
      parse(request('/agent/usage', { signal }), agentUsageSchema),
    getAgentSettings: (signal?: AbortSignal) =>
      parse(request('/settings/agent', { signal }), agentSettingsSchema),
    setAgentSettings: (payload: AgentSettings) =>
      parse(
        request('/settings/agent', { method: 'PUT', payload }),
        agentSettingsSchema,
      ),
    sendAgentMessage,
    /** Replaces the key of the calling device; the old one stops working. */
    rotateDeviceKey: () =>
      parse(
        request('/auth/devices/current/token', { method: 'POST' }),
        deviceKeySchema,
      ),
  }
}
