import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  errorSchema,
  boardSchema,
  taskSchema,
  taskInputSchema,
  taskUpdateSchema,
  projectInputSchema,
  projectSchema,
  projectsSchema,
  projectArtifactSchema,
  projectArtifactsSchema,
  maxProjectArtifacts,
} from '@promethee/contracts'
import type { Profile, RealtimeEvent } from '@promethee/contracts'
import { requireProfile } from '../auth/require-profile.js'
import type { ProjectsRepository } from '@promethee/database'
import { serializeAttachedArtifact } from '../artifacts/serialize.js'
import type { EventBus } from '../events/bus.js'

type Notice = RealtimeEvent extends infer Event
  ? Event extends RealtimeEvent
    ? Omit<Event, 'by'>
    : never
  : never

interface Options {
  repository: ProjectsRepository
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
  events: EventBus
}

type Record = NonNullable<Awaited<ReturnType<ProjectsRepository['get']>>>
function serialize({ createdAt, createdBy, ...project }: Record) {
  return {
    ...project,
    createdAt: createdAt.toISOString(),
    createdBy: createdBy.displayName,
  }
}

function serializeAttachment({
  attachedBy,
  ...attachment
}: Parameters<typeof serializeAttachedArtifact>[0] & {
  attachedBy: { displayName: string }
}) {
  return {
    ...serializeAttachedArtifact(attachment),
    attachedBy: attachedBy.displayName,
  }
}

export const projectsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, getProfile, events },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profileOf = requireProfile(app, getProfile)
  /** Publishes a notice once the write succeeded, signed by the caller. */
  const notify = (request: FastifyRequest, event: Notice) =>
    events.publish({ ...event, by: profileOf(request).id } as RealtimeEvent)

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
      const profile = profileOf(request)
      const project = await repository.create(profile.id, request.body)
      notify(request, { type: 'project.created', projectId: project.id })
      reply.header('Location', `/api/v1/projects/${project.id}`)
      return reply.status(201).send(serialize(project))
    },
  )
  const boardParams = z.object({ id: z.uuid() })
  const taskParams = boardParams.extend({ taskId: z.uuid() })
  const tasksUrl = '/projects/:id/tasks'

  app.get(
    tasksUrl,
    {
      schema: {
        params: boardParams,
        response: {
          200: boardSchema,
          400: errorSchema,
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params
      if (!(await repository.get(id)))
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const [tasks, assignees] = await Promise.all([
        repository.listTasks(id),
        repository.listAssignees(),
      ])
      return reply.status(200).send({ tasks, assignees })
    },
  )

  app.post(
    tasksUrl,
    {
      bodyLimit: 4096,
      schema: {
        params: boardParams,
        body: taskInputSchema,
        response: {
          201: taskSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params
      if (!(await repository.get(id)))
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      if (
        request.body.assigneeId &&
        !(await repository.assigneeExists(request.body.assigneeId))
      ) {
        return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      }
      const task = await repository.createTask(id, request.body)
      notify(request, {
        type: 'task.changed',
        projectId: id,
        taskId: task.id,
        version: task.version,
      })
      return reply.status(201).send(task)
    },
  )

  app.patch(
    tasksUrl + '/:taskId',
    {
      bodyLimit: 4096,
      schema: {
        params: taskParams,
        body: taskUpdateSchema,
        response: {
          200: taskSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      if (
        request.body.assigneeId &&
        !(await repository.assigneeExists(request.body.assigneeId))
      ) {
        return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      }
      const result = await repository.updateTask(
        request.params.id,
        request.params.taskId,
        request.body,
      )
      if (result.task) {
        notify(request, {
          type: 'task.changed',
          projectId: request.params.id,
          taskId: result.task.id,
          version: result.task.version,
        })
        return reply.status(200).send(result.task)
      }
      if (result.reason === 'NOT_FOUND')
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply.status(409).send({ error: { code: 'CONFLICT' } })
    },
  )

  const artifactsUrl = '/projects/:id/artifacts'
  const artifactParams = boardParams.extend({ artifactId: z.uuid() })

  app.get(
    artifactsUrl,
    {
      schema: {
        params: boardParams,
        response: {
          200: projectArtifactsSchema,
          400: errorSchema,
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params
      const [project, attachments] = await Promise.all([
        repository.get(id),
        repository.listArtifacts(id),
      ])
      if (!project)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply
        .status(200)
        .send({ entries: attachments.map(serializeAttachment) })
    },
  )

  app.put(
    artifactsUrl + '/:artifactId',
    {
      schema: {
        params: artifactParams,
        response: {
          200: projectArtifactSchema,
          201: projectArtifactSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const profile = profileOf(request)
      const result = await repository.attachArtifact(
        request.params.id,
        request.params.artifactId,
        profile.id,
      )
      if (result.reason === 'NOT_FOUND')
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      if (result.reason === 'LIMIT')
        return reply.status(409).send({
          error: {
            code: 'ATTACHMENT_LIMIT',
            params: { limit: maxProjectArtifacts },
          },
        })
      // Attaching an already attached file changes nothing (200).
      if (result.created)
        notify(request, {
          type: 'project.artifacts.changed',
          projectId: request.params.id,
        })
      return reply
        .status(result.created ? 201 : 200)
        .send(serializeAttachment(result.attachment))
    },
  )

  app.delete(
    artifactsUrl + '/:artifactId',
    {
      schema: {
        params: artifactParams,
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id, artifactId } = request.params
      if (!(await repository.get(id)))
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      const { count } = await repository.detachArtifact(id, artifactId)
      if (count > 0)
        notify(request, { type: 'project.artifacts.changed', projectId: id })
      return reply.status(204).send()
    },
  )
}
