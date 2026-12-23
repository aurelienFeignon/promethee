import type { ProjectInput, TaskInput, TaskUpdate } from '@promethee/contracts'
import { maxProjectArtifacts } from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'
import { artifactMetadata } from './artifacts.js'

const projectFields = {
  id: true,
  title: true,
  description: true,
  createdAt: true,
  createdBy: { select: { displayName: true } },
} as const

const taskFields = {
  id: true,
  title: true,
  status: true,
  version: true,
  assigneeId: true,
} as const

const attachmentFields = {
  attachedAt: true,
  attachedBy: { select: { displayName: true } },
  artifact: { select: artifactMetadata },
} as const

export function createProjectsRepository(client: PrismaClient) {
  return {
    listArtifacts: (projectId: string) =>
      client.projectArtifact.findMany({
        where: { projectId },
        select: attachmentFields,
        orderBy: [{ attachedAt: 'asc' }, { artifactId: 'asc' }],
        take: maxProjectArtifacts,
      }),
    /** Idempotent: attaching a file twice keeps the first attachment. */
    async attachArtifact(
      projectId: string,
      artifactId: string,
      attachedById: string,
    ) {
      const key = { projectId_artifactId: { projectId, artifactId } }
      const attach = () =>
        client.$transaction(async (transaction) => {
          const existing = await transaction.projectArtifact.findUnique({
            where: key,
            select: attachmentFields,
          })
          if (existing) return { attachment: existing, created: false } as const
          const [project, artifact, count] = await Promise.all([
            transaction.project.findUnique({
              where: { id: projectId },
              select: { id: true },
            }),
            transaction.artifact.findUnique({
              where: { id: artifactId },
              select: { id: true },
            }),
            transaction.projectArtifact.count({ where: { projectId } }),
          ])
          if (!project || !artifact) return { reason: 'NOT_FOUND' } as const
          if (count >= maxProjectArtifacts) return { reason: 'LIMIT' } as const
          const attachment = await transaction.projectArtifact.create({
            data: { projectId, artifactId, attachedById },
            select: attachmentFields,
          })
          return { attachment, created: true } as const
        })
      try {
        return await attach()
      } catch (error) {
        // A concurrent request attached the same file first.
        if (
          error instanceof Error &&
          'code' in error &&
          error.code === 'P2002'
        ) {
          const attachment = await client.projectArtifact.findUnique({
            where: key,
            select: attachmentFields,
          })
          if (attachment) return { attachment, created: false } as const
        }
        throw error
      }
    },
    detachArtifact: (projectId: string, artifactId: string) =>
      client.projectArtifact.deleteMany({ where: { projectId, artifactId } }),
    listTasks: (projectId: string) =>
      client.projectTask.findMany({
        where: { projectId },
        select: taskFields,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    listAssignees: () =>
      client.user.findMany({
        select: { id: true, displayName: true },
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      }),
    assigneeExists: (id: string) =>
      client.user.findUnique({ where: { id }, select: { id: true } }),
    createTask: (projectId: string, input: TaskInput) =>
      client.projectTask.create({
        data: { ...input, projectId },
        select: taskFields,
      }),
    async updateTask(
      projectId: string,
      id: string,
      { version, status, assigneeId }: TaskUpdate,
    ) {
      const [task] = await client.projectTask.updateManyAndReturn({
        where: { projectId, id, version },
        data: { status, assigneeId, version: { increment: 1 } },
        select: taskFields,
      })
      if (task) return { task } as const
      const existing = await client.projectTask.findUnique({
        where: { id, projectId },
        select: { id: true },
      })
      return { reason: existing ? 'CONFLICT' : 'NOT_FOUND' } as const
    },
    list: (skip: number, take: number) =>
      client.project.findMany({
        skip,
        take,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: projectFields,
      }),
    get: (id: string) =>
      client.project.findUnique({ where: { id }, select: projectFields }),
    create: (createdById: string, input: ProjectInput) =>
      client.project.create({
        data: { ...input, createdById },
        select: projectFields,
      }),
  }
}

export type ProjectsRepository = ReturnType<typeof createProjectsRepository>
