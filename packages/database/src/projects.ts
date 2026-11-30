import type { ProjectInput, TaskInput, TaskUpdate } from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'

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

export function createProjectsRepository(client: PrismaClient) {
  return {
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
