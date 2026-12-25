import { randomUUID } from 'node:crypto'
import { mkdir, open, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  artifactFilenameSchema,
  artifactSchema,
  artifactsSchema,
  errorSchema,
  maxArtifactBytes,
  maxArtifactPageSize,
} from '@promethee/contracts'
import type { ApiErrorCode, Profile } from '@promethee/contracts'
import type { ArtifactsRepository } from '@promethee/database'
import { serializeArtifact as serialize } from './serialize.js'
import type { ArtifactMetadata as Metadata } from './serialize.js'
import { createMeshChecker } from './mesh-check.js'
import type { MeshChecker, ServerMeshCheck } from './mesh-check.js'
import { templateSource } from '../templates/catalog.js'

export interface ArtifactStorage {
  repository: ArtifactsRepository
  directory: string
  /** The check of a template's STL (T7); a thread per check by default. */
  meshChecker?: MeshChecker
}

interface Options extends ArtifactStorage {
  /** Profile the access hook authenticated for the request. */
  profileOf: (request: FastifyRequest) => Profile
}

function filenameHeader(encoded: string | string[] | undefined) {
  if (typeof encoded !== 'string' || encoded.length > 1440) return null
  try {
    const result = artifactFilenameSchema.safeParse(decodeURIComponent(encoded))
    return result.success ? result.data : null
  } catch {
    return null
  }
}

/** The template an upload says it comes from, `undefined` without one. */
function templateHeader(value: string | string[] | undefined) {
  if (value === undefined) return undefined
  return typeof value === 'string' ? (templateSource(value) ?? null) : null
}

/** The refusal of a template's STL, by the reason of the check. */
function meshRefusal(check: Exclude<ServerMeshCheck, { ok: true }>): {
  code: ApiErrorCode
  params?: Record<string, string | number>
} {
  if (check.code === 'NOT_MANIFOLD')
    return { code: 'MESH_NOT_MANIFOLD', params: { reason: check.reason } }
  if (check.code === 'OUT_OF_BED') {
    const [x, y, z] = check.size
    return { code: 'MESH_OUT_OF_BED', params: { x, y, z } }
  }
  if (check.code === 'CHECK_FAILED')
    return { code: 'MESH_CHECK_FAILED', params: { reason: check.reason } }
  return { code: 'INVALID_ARTIFACT' }
}

function binarySTL(buffer: Buffer) {
  if (buffer.length < 134) return 0
  const triangles = buffer.readUInt32LE(80)
  if (buffer.length !== 84 + triangles * 50) return 0
  for (let offset = 84; offset < buffer.length; offset += 50) {
    for (let coordinate = offset; coordinate < offset + 48; coordinate += 4) {
      if (!Number.isFinite(buffer.readFloatLE(coordinate))) return 0
    }
  }
  return triangles
}

export const artifactsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, directory, profileOf, meshChecker },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const meshes =
    meshChecker ??
    createMeshChecker(undefined, (details) =>
      instance.log.info(details, 'Template mesh checked'),
    )

  app.addContentTypeParser(
    'application/octet-stream',
    { parseAs: 'buffer', bodyLimit: maxArtifactBytes },
    (_request, body, done) => done(null, body),
  )
  app.setErrorHandler((error, request, reply) => {
    if (
      error instanceof Error &&
      'statusCode' in error &&
      error.statusCode === 413
    ) {
      return reply.status(413).send({ error: { code: 'ARTIFACT_TOO_LARGE' } })
    }
    throw error
  })

  app.get(
    '/artifacts',
    {
      schema: {
        querystring: z.object({
          page: z.coerce.number().int().min(1).max(100000).default(1),
          size: z.coerce
            .number()
            .int()
            .min(1)
            .max(maxArtifactPageSize)
            .default(20),
          mine: z.enum(['true', 'false']).default('false'),
        }),
        response: { 200: artifactsSchema, 400: errorSchema, 401: errorSchema },
      },
    },
    async (request, reply) => {
      const profile = profileOf(request)
      const { page, size, mine } = request.query
      const files = await repository.list(
        (page - 1) * size,
        size + 1,
        mine === 'true' ? profile.id : undefined,
      )
      return reply.status(200).send({
        entries: files.slice(0, size).map(serialize),
        hasMore: files.length > size,
      })
    },
  )

  app.post(
    '/artifacts',
    {
      bodyLimit: maxArtifactBytes,
      schema: {
        response: {
          201: artifactSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          413: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = profileOf(request)
      const filename = filenameHeader(request.headers['x-artifact-name'])
      const body = request.body
      if (!filename || !Buffer.isBuffer(body))
        return reply.status(400).send({ error: { code: 'INVALID_ARTIFACT' } })
      const triangles = binarySTL(body)
      if (!triangles)
        return reply.status(400).send({ error: { code: 'INVALID_ARTIFACT' } })
      // A template's STL passes the two blocking checks of T7 again, here:
      // manifold, and inside the build plate. Nothing is repaired.
      const template = templateHeader(request.headers['x-artifact-template'])
      if (template === null)
        return reply.status(400).send({ error: { code: 'INVALID_ARTIFACT' } })
      if (template) {
        const check = await meshes.check(new Uint8Array(body))
        if (!check.ok)
          return reply.status(400).send({ error: meshRefusal(check) })
      }
      const id = randomUUID()
      const path = resolve(directory, id)
      await mkdir(directory, { recursive: true, mode: 0o700 })
      const file = await open(path, 'wx', 0o600)
      let artifact: Metadata
      try {
        try {
          await file.writeFile(body)
          await file.sync()
        } finally {
          await file.close()
        }
        artifact = await repository.create({
          id,
          filename,
          size: body.length,
          triangles,
          uploadedById: profile.id,
        })
      } catch (error) {
        await unlink(path).catch((cleanup: unknown) =>
          request.log.warn(
            { err: cleanup, artifactId: id },
            'Artifact cleanup failed',
          ),
        )
        throw error
      }
      reply.header('Location', `/api/v1/artifacts/${id}/download`)
      return reply.status(201).send(serialize(artifact))
    },
  )

  app.get(
    '/artifacts/:id/download',
    { schema: { params: z.object({ id: z.uuid() }) } },
    async (request, reply) => {
      const artifact = await repository.get(request.params.id)
      if (!artifact)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      let file
      try {
        file = await open(resolve(directory, artifact.id), 'r')
      } catch (error) {
        if (
          error instanceof Error &&
          'code' in error &&
          error.code === 'ENOENT'
        ) {
          return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
        }
        throw error
      }
      const name = encodeURIComponent(artifact.filename).replace(
        /['()*]/g,
        (value) => '%' + value.charCodeAt(0).toString(16),
      )
      return reply
        .type('application/octet-stream')
        .header('X-Content-Type-Options', 'nosniff')
        .header('Content-Disposition', `attachment; filename*=UTF-8''${name}`)
        .header('Content-Length', artifact.size)
        .send(file.createReadStream())
    },
  )
}
