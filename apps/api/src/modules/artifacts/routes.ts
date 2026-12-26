import { randomUUID } from 'node:crypto'
import { mkdir, open, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  artifactFilenameSchema,
  artifactSchema,
  artifactsSchema,
  errorSchema,
  maxArtifactBytes,
  maxArtifactPageSize,
  binaryStlTriangles,
} from '@promethee/contracts'
import type { MeshCheck, Profile } from '@promethee/contracts'
import type { ArtifactsRepository } from '@promethee/database'
import { serializeArtifact as serialize } from './serialize.js'
import type { ArtifactMetadata as Metadata } from './serialize.js'
import { meshRefusal } from './mesh-check.js'
import type { MeshChecker } from './mesh-check.js'
import {
  templateSource,
  templateSources,
} from '@promethee/contracts/template-catalog'

/**
 * The names of the parts that stay in the browser (A14 révisée): the
 * library refuses a file of that name, as a last reminder, not a
 * frontier (a file renamed passes).
 */
const browserOnlyNames = new Set(
  templateSources.flatMap(({ browserOnly, downloadName }) =>
    browserOnly && downloadName ? [downloadName.toLowerCase()] : [],
  ),
)

export interface ArtifactStorage {
  repository: ArtifactsRepository
  directory: string
  /**
   * The check of a template's STL (T7) and of a print slip (T8); a thread
   * per check by default, shared by both.
   */
  meshChecker?: MeshChecker
}

interface Options extends ArtifactStorage {
  meshChecker: MeshChecker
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

export const artifactsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, directory, profileOf, meshChecker: meshes },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()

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

  const triangleCount = (body: Buffer) =>
    binaryStlTriangles(new DataView(body.buffer, body.byteOffset, body.length))

  /** Keeps an STL already read and checked, under `filename`. */
  async function store(
    request: FastifyRequest,
    reply: FastifyReply,
    filename: string,
    body: Buffer,
    triangles: number,
    check?: MeshCheck,
  ) {
    const profile = profileOf(request)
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
      artifact = await repository.create(
        {
          id,
          filename,
          size: body.length,
          triangles,
          uploadedById: profile.id,
        },
        check,
      )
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
  }

  const uploadResponses = {
    201: artifactSchema,
    400: errorSchema,
    401: errorSchema,
    403: errorSchema,
    413: errorSchema,
    503: errorSchema,
  }

  app.post(
    '/artifacts',
    { bodyLimit: maxArtifactBytes, schema: { response: uploadResponses } },
    async (request, reply) => {
      const filename = filenameHeader(request.headers['x-artifact-name'])
      const body = request.body
      if (!filename || !Buffer.isBuffer(body))
        return reply.status(400).send({ error: { code: 'INVALID_ARTIFACT' } })
      if (browserOnlyNames.has(filename.trim().toLowerCase()))
        return reply
          .status(400)
          .send({ error: { code: 'TEMPLATE_BROWSER_ONLY' } })
      const triangles = triangleCount(body)
      if (!triangles)
        return reply.status(400).send({ error: { code: 'INVALID_ARTIFACT' } })
      return store(request, reply, filename, body, triangles)
    },
  )

  // The part a reviewed template rendered in the browser (T7): it passes
  // the two blocking checks again, here, manifold and inside the build
  // plate. Nothing is repaired; the API never runs a `.scad`. A part that
  // stays in the browser (the keychain) is refused before anything.
  app.post(
    '/artifacts/templates/:slug',
    {
      bodyLimit: maxArtifactBytes,
      schema: {
        params: z.object({
          slug: z.enum(templateSources.map(({ slug }) => slug)),
        }),
        response: uploadResponses,
      },
      // Before the body is read, after the authentication of the API.
      onRequest: async (request, reply) => {
        const { slug } = request.params as { slug?: string }
        if (templateSource(slug)?.browserOnly)
          return reply
            .status(400)
            .send({ error: { code: 'TEMPLATE_BROWSER_ONLY' } })
      },
    },
    async (request, reply) => {
      const body = request.body
      const triangles = Buffer.isBuffer(body) ? triangleCount(body) : 0
      if (!triangles)
        return reply.status(400).send({ error: { code: 'INVALID_ARTIFACT' } })
      const check = await meshes.check(
        new Uint8Array(body as Buffer),
        'template',
      )
      if (check === 'busy')
        return reply.status(503).send({ error: { code: 'MESH_CHECK_BUSY' } })
      if (!check.ok)
        return reply.status(400).send({ error: meshRefusal(check) })
      return store(
        request,
        reply,
        `${request.params.slug}.stl`,
        body as Buffer,
        triangles,
        // The verdict of the slip of this file (T8), known already.
        check,
      )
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
