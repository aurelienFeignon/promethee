import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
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
import type { Profile } from '@promethee/contracts'
import type { ProjectsRepository } from '@promethee/database'
import { serializeAttachedArtifact } from '../artifacts/serialize.js'
import { notifier } from '../events/bus.js'
import type { EventBus } from '../events/bus.js'
import {
  boardViewerOf,
  listProjects,
  readBoard,
  readProject,
  serializeProject,
  serializeTasks,
  youngChildren,
} from './read.js'
import { stepHazard, stepMode, stepText } from './steps.js'

/** Whether one of `ids` is a child's account. */
const childrenAmong = async (
  repository: Pick<ProjectsRepository, 'birthsOf'>,
  ids: readonly string[],
) => (await repository.birthsOf(ids)).some(({ role }) => role === 'CHILD')

const refuseHazard = (reply: FastifyReply, hazard: string) =>
  reply
    .status(409)
    .send({ error: { code: 'HAZARD_REFUSED' as const, params: { hazard } } })

interface Options {
  repository: ProjectsRepository
  /** Profile the access hook authenticated for the request. */
  profileOf: (request: FastifyRequest) => Profile
  events: EventBus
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
  { repository, profileOf, events },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const notify = notifier(events, profileOf)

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
    async (request, reply) =>
      reply
        .status(200)
        .send(await listProjects(repository, request.query.page)),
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
      const project = await readProject(repository, request.params.id)
      if (!project)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply.status(200).send(project)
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
      return reply.status(201).send(serializeProject(project))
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
      const board = await readBoard(
        repository,
        request.params.id,
        boardViewerOf(request, profileOf),
      )
      if (!board)
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply.status(200).send(board)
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
          409: errorSchema,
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
      // The mode and the hazard come from the text of the task, as for a
      // plan (T6). A child never writes a refused one; an adult may note
      // its own, with the adult and its hazard told on the card.
      const profile = profileOf(request)
      const text = stepText(request.body)
      const hazard = stepHazard(text)
      const people = [
        profile.id,
        ...(request.body.assigneeId ? [request.body.assigneeId] : []),
      ]
      if (
        hazard &&
        (profile.role === 'CHILD' ||
          (await childrenAmong(repository, people.slice(1))))
      )
        return refuseHazard(reply, hazard)
      const young = await youngChildren(repository, people)
      const record = await repository.createTask(id, request.body, {
        mode: young.size > 0 ? 'WITH_ADULT' : stepMode(text),
        hazard,
      })
      const [task] = await serializeTasks(
        repository,
        [record],
        boardViewerOf(request, profileOf),
      )
      notify(request, {
        type: 'task.changed',
        projectId: id,
        taskId: record.id,
        version: record.version,
      })
      return reply.status(201).send(task!)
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
      // A task that names a hazard never goes to a child (T6).
      const result = await repository.updateTask(
        request.params.id,
        request.params.taskId,
        request.body,
        {
          hazardFree:
            request.body.assigneeId !== null &&
            (await childrenAmong(repository, [request.body.assigneeId])),
        },
      )
      if (result.task) {
        notify(request, {
          type: 'task.changed',
          projectId: request.params.id,
          taskId: result.task.id,
          version: result.task.version,
        })
        const [task] = await serializeTasks(
          repository,
          [result.task],
          boardViewerOf(request, profileOf),
        )
        return reply.status(200).send(task!)
      }
      if (result.reason === 'NOT_FOUND')
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      if (result.reason === 'HAZARD') return refuseHazard(reply, result.hazard)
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
