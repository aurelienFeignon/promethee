import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  printLaunchInputSchema,
  printLaunchSchema,
  printSlipSchema,
} from '@promethee/contracts'
import type {
  AccountsRepository,
  ArtifactsRepository,
} from '@promethee/database'
import { isAdult } from '../access/access.js'
import { meshRefusal } from '../artifacts/mesh-check.js'
import type { MeshChecker, ServerMeshCheck } from '../artifacts/mesh-check.js'
import { serializeArtifact } from '../artifacts/serialize.js'
import { createAttemptLimiter, refuseAttempt } from '../auth/attempts.js'
import type { Authenticated } from '../auth/routes.js'
import type { ParentCodeChecker } from '../parent-code/checker.js'
import { isRefusal } from '../refusal.js'
import { errorResponses, fail, sendError } from '../replies.js'
import { missingPrintLessons } from './lesson.js'
import type { MissingLessons, SlicingLessonSource } from './lesson.js'
import { serializePrintLaunch } from './serialize.js'

export interface PrintOptions {
  artifacts: {
    repository: Pick<
      ArtifactsRepository,
      'get' | 'meshCheck' | 'recordMeshCheck'
    >
    directory: string
    /** The check of T7, shared with the uploads of the templates. */
    meshChecker: MeshChecker
  }
  curriculum: SlicingLessonSource
  accounts: Pick<AccountsRepository, 'recordPrintLaunch'>
  authOf: (request: FastifyRequest) => Authenticated
  /** The parent codes of the guardians, under the limits of T5. */
  parentCodes: ParentCodeChecker
  /** The clock of the checks that failed, for the tests. */
  now?: () => number
}

/** How long a check past a bound (time, memory) is answered again. */
export const failedCheckMs = 10 * 60_000

/** Slips an account may open in a minute: each may check a file. */
export const slipsPerMinute = 30

/**
 * The print slip of a file of the library (ADR 0006, T8) and the journal
 * « who started ». Nothing here reaches the printer: no network, no
 * upload, no start. The slip gives the verdict of the two blocking checks
 * of T7 on the file, kept on it once known; a child sees it once the
 * lessons are done (D6).
 */
export const printRoutes: FastifyPluginAsync<PrintOptions> = async (
  instance,
  {
    artifacts,
    curriculum,
    accounts,
    authOf,
    parentCodes,
    now = () => Date.now(),
  },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const params = z.object({ id: z.uuid() })
  // A check past a bound is no verdict: answered again for a while only.
  const failed = new Map<string, { check: ServerMeshCheck; until: number }>()
  // Checks under way, by file: two slips at once wait for the same one.
  const running = new Map<string, Promise<ServerMeshCheck | 'busy' | null>>()
  const slips = createAttemptLimiter({
    limit: slipsPerMinute,
    windowMs: 60_000,
  })

  /** Checks a stored file and keeps its verdict; null when it is gone. */
  async function check(id: string) {
    let stl: Buffer
    try {
      stl = await readFile(resolve(artifacts.directory, id))
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
        return null
      throw error
    }
    const checked = await artifacts.meshChecker.check(
      new Uint8Array(stl),
      'slip',
    )
    if (checked === 'busy') return checked
    if (!checked.ok && checked.code === 'CHECK_FAILED') {
      const at = now()
      for (const [key, kept] of failed) if (kept.until <= at) failed.delete(key)
      failed.set(id, { check: checked, until: at + failedCheckMs })
      return checked
    }
    await artifacts.repository.recordMeshCheck(id, checked)
    // The verdict as kept: a long status of `manifold-3d` cut, as read.
    return (await artifacts.repository.meshCheck(id)) ?? checked
  }

  /** The verdict of a file, checked once; null when the file is gone. */
  async function verdictOf(id: string) {
    const kept = await artifacts.repository.meshCheck(id)
    if (kept) return kept
    const recent = failed.get(id)
    if (recent && recent.until > now()) return recent.check
    let pending = running.get(id)
    if (!pending) {
      pending = check(id).finally(() => running.delete(id))
      running.set(id, pending)
    }
    return pending
  }

  const lessonsRequired = (
    reply: Parameters<typeof sendError>[0],
    { missing, path }: MissingLessons,
  ) =>
    sendError(reply, 409, 'LESSON_REQUIRED', {
      missing: missing.join(','),
      path,
    })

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
      const attempt = slips.take(actor.id)
      if (!attempt.allowed) return refuseAttempt(reply, attempt)
      const [artifact, lessons] = await Promise.all([
        artifacts.repository.get(request.params.id),
        missingPrintLessons(curriculum, actor),
      ])
      if (!artifact) return sendError(reply, 404, 'NOT_FOUND')
      if (lessons) return lessonsRequired(reply, lessons)
      const verdict = await verdictOf(artifact.id)
      if (!verdict) return sendError(reply, 404, 'NOT_FOUND')
      if (verdict === 'busy') return sendError(reply, 503, 'MESH_CHECK_BUSY')
      return { artifact: serializeArtifact(artifact), check: verdict }
    },
  )

  // The adult says it started the print, on the printer's screen: its
  // parent code on the child's account, a tick on its own for one of its
  // children. The child can never say it for its adult, and no start is
  // recorded on a file that did not pass the checks.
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
      const adult = isAdult(actor)
      if (adult) {
        if (parentCode !== undefined || !childId)
          return sendError(reply, 400, 'INVALID_REQUEST')
        if (!actor.childIds.includes(childId))
          return sendError(reply, 403, 'FORBIDDEN')
      } else {
        if (childId !== undefined && childId !== actor.id)
          return sendError(reply, 400, 'INVALID_REQUEST')
        const lessons = await missingPrintLessons(curriculum, actor)
        if (lessons) return lessonsRequired(reply, lessons)
      }
      // The verdict the slip gave: none yet, or a refusal, records nothing.
      const verdict = await artifacts.repository.meshCheck(artifact.id)
      if (!verdict) return sendError(reply, 409, 'MESH_CHECK_FAILED')
      if (!verdict.ok) {
        const { code, params } = meshRefusal(verdict)
        return sendError(reply, 409, code, params)
      }
      let launch = { childId: childId ?? actor.id, adultId: actor.id }
      if (!adult) {
        const checked = await parentCodes.check(actor, parentCode, {
          credential,
          address: request.ip,
        })
        if (isRefusal(checked)) return fail(reply, checked)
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
      return reply.status(201).send(serializePrintLaunch(recorded))
    },
  )
}
