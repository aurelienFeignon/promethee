import type { ProjectInput } from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'

const projectFields = {
  id: true,
  title: true,
  description: true,
  createdAt: true,
  createdBy: { select: { displayName: true } },
} as const

export function createProjectsRepository(client: PrismaClient) {
  return {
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
