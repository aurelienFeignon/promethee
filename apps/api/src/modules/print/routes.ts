import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  printLaunchInputSchema,
  printLaunchSchema,
  printSlipLesson,
  printSlipSchema,
} from '@promethee/contracts'
import type { PrintSlip } from '@promethee/contracts'
import type {
  AccountsRepository,
  ArtifactsRepository,
} from '@promethee/database'
import { isAdult } from '../access/access.js'
import type { Actor } from '../access/access.js'
import type { MeshChecker, ServerMeshCheck } from '../artifacts/mesh-check.js'
import { serializeArtifact } from '../artifacts/serialize.js'
import type { Authenticated } from '../auth/routes.js'
import { errorResponses, sendError } from '../replies.js'
import { isRefusal } from '../agent/refusal.js'
import type { Refusal } from '../agent/refusal.js'
import type { SessionInfo } from '../agent/service.js'
import { slicingLessonRequired } from './lesson.js'
import type { SlicingLessonSource } from './lesson.js'

export interface PrintOptions {
  artifacts: {
    repository: Pick<ArtifactsRepository, 'get'>
    directory: string
    /** The check of T7, shared with the uploads of the templates. */
    meshChecker: MeshChecker
  }
  curriculum: SlicingLessonSource
  accounts: Pick<AccountsRepository, 'recordPrintLaunch'>
  authOf: (request: FastifyRequest) => Authenticated
  /** The parent code of a guardian of the child, under the limits of T5. */
  checkParentCode: (
    actor: Actor,
    code: string | undefined,
    session: SessionInfo,
  ) => Promise<Refusal | { confirmedBy: string }>
}

/** Checks kept in memory: a file of the library never changes. */
const maxKeptChecks = 200

/**
 * Keeps the verdict of a file, the oldest one dropped past `max`. A full
 * queue or a bound reached may pass another time: they are not kept.
 */
export function keepVerdict(
  checks: Map<string, ServerMeshCheck>,
  id: string,
  check: ServerMeshCheck | 'busy',
  max = maxKeptChecks,
) {
  if (check === 'busy' || (!check.ok && check.code === 'CHECK_FAILED')) return
  if (checks.size >= max) checks.delete(checks.keys().next().value!)
  checks.set(id, check)
}

/** The check of a slip, as the contracts say it. */
function slipCheck(check: ServerMeshCheck): PrintSlip['check'] {
  if (check.ok)
    return { ok: true, triangles: check.triangles, size: check.size }
  return {
    ok: false,
    code: check.code,
    ...('size' in check && { size: check.size }),
  }
}

/**
 * The print slip of a file of the library (ADR 0006, T8) and the journal
 * « who started ». Nothing here reaches the printer: no network, no
 * upload, no start. The slip runs the two blocking checks of T7 again on
 * the file; a child sees it once the slicing lesson is done (D6).
 */
export const printRoutes: FastifyPluginAsync<PrintOptions> = async (
  instance,
  { artifacts, curriculum, accounts, authOf, checkParentCode },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const params = z.object({ id: z.uuid() })
  const checks = new Map<string, ServerMeshCheck>()

  /** The check of a stored file, null when the file is gone. */
  async function checkOf(id: string) {
    const kept = checks.get(id)
    if (kept) return kept
    let stl: Buffer
    try {
      stl = await readFile(resolve(artifacts.directory, id))
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
        return null
      throw error
    }
    const check = await artifacts.meshChecker.check(new Uint8Array(stl))
    keepVerdict(checks, id, check)
    return check
  }

  const lessonRequired = (reply: Parameters<typeof sendError>[0]) =>
    sendError(reply, 409, 'LESSON_REQUIRED', { ...printSlipLesson })

  app.get(
    '/artifacts/:id/print-slip',
    {
      schema: {
        params,
        response: { 200: printSlipSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      const artifact = await artifacts.repository.get(request.params.id)
      if (!artifact) return sendError(reply, 404, 'NOT_FOUND')
      if (await slicingLessonRequired(curriculum, actor))
        return lessonRequired(reply)
      const check = await checkOf(artifact.id)
      if (!check) return sendError(reply, 404, 'NOT_FOUND')
      if (check === 'busy') return sendError(reply, 503, 'MESH_CHECK_BUSY')
      return { artifact: serializeArtifact(artifact), check: slipCheck(check) }
    },
  )

  // The adult says it started the print, on the printer's screen: its
  // parent code on the child's account, a tick on its own for one of its
  // children. The child can never say it for its adult.
  app.post(
    '/artifacts/:id/print-launches',
    {
      bodyLimit: 1024,
      schema: {
        params,
        body: printLaunchInputSchema,
        response: { 201: printLaunchSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const { actor, credential } = authOf(request)
      const { childId, parentCode } = request.body
      const artifact = await artifacts.repository.get(request.params.id)
      if (!artifact) return sendError(reply, 404, 'NOT_FOUND')
      let launch: { childId: string; adultId: string }
      if (isAdult(actor)) {
        if (parentCode !== undefined || !childId)
          return sendError(reply, 400, 'INVALID_REQUEST')
        if (!actor.childIds.includes(childId))
          return sendError(reply, 403, 'FORBIDDEN')
        launch = { childId, adultId: actor.id }
      } else {
        if (childId !== undefined && childId !== actor.id)
          return sendError(reply, 400, 'INVALID_REQUEST')
        if (await slicingLessonRequired(curriculum, actor))
          return lessonRequired(reply)
        const checked = await checkParentCode(actor, parentCode, {
          credential,
          address: request.ip,
        })
        if (isRefusal(checked)) {
          if (checked.retryAfter !== undefined)
            reply.header('Retry-After', checked.retryAfter)
          return sendError(reply, checked.status, checked.code, checked.params)
        }
        launch = { childId: actor.id, adultId: checked.confirmedBy }
      }
      const recorded = await accounts.recordPrintLaunch(
        { ...launch, artifactId: artifact.id, filename: artifact.filename },
        new Date(),
      )
      request.log.info(
        { artifactId: artifact.id, launchId: recorded.id },
        'Print start recorded',
      )
      return reply.status(201).send({
        id: recorded.id,
        filename: recorded.filename,
        adult: recorded.adult?.displayName ?? null,
        at: recorded.createdAt.toISOString(),
      })
    },
  )
}
