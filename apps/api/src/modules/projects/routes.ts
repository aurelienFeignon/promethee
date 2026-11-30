import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  errorSchema,
  projectInputSchema,
  projectSchema,
  projectsSchema,
} from '@promethee/contracts'
import type { Profile } from '@promethee/contracts'
import type { ProjectsRepository } from '@promethee/database'

interface Options {
  repository: ProjectsRepository
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
}

type Record = NonNullable<Awaited<ReturnType<ProjectsRepository['get']>>>
function serialize({ createdAt, createdBy, ...project }: Record) {
  return {
    ...project,
    createdAt: createdAt.toISOString(),
    createdBy: createdBy.displayName,
  }
}

export const projectsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, getProfile },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profiles = new WeakMap<FastifyRequest, Profile>()
  app.addHook('onRequest', async (request, reply) => {
    const profile = await getProfile(request)
    if (!profile)
      return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
    profiles.set(request, profile)
  })

  app.get(
    '/projects',
    {
      schema: {
        querystring: z.object({
          page: z.coerce.number().int().min(1).max(100000).default(1),
        }),
        response: { 200: projectsSchema, 400: errorSchema, 401: errorSchema },
      },
    },
    async (request, reply) => {
      const size = 20
      const records = await repository.list(
        (request.query.page - 1) * size,
        size + 1,
      )
      return reply.status(200).send({
        entries: records.slice(0, size).map(serialize),
        hasMore: records.length > size,
      })
    },
  )

  app.get(
    '/projects/:id',
    {
      schema: {
        params: z.object({ id: z.uuid() }),
        response: {
          200: projectSchema,
          400: errorSchema,
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const project = await repository.get(request.params.id)
      if (!project)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply.status(200).send(serialize(project))
    },
  )

  app.post(
    '/projects',
    {
      bodyLimit: 16384,
      schema: {
        body: projectInputSchema,
        response: {
          201: projectSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = profiles.get(request)
      if (!profile)
        return reply.status(401).send({ error: { code: 'UNAUTHENTICATED' } })
      const project = await repository.create(profile.id, request.body)
      reply.header('Location', `/api/v1/projects/${project.id}`)
      return reply.status(201).send(serialize(project))
    },
  )
}
