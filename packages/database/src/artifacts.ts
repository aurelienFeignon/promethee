import type { PrismaClient } from '../generated/prisma/client.js'

const metadata = {
  id: true,
  filename: true,
  size: true,
  triangles: true,
  createdAt: true,
  uploadedBy: { select: { displayName: true } },
} as const

export function createArtifactsRepository(client: PrismaClient) {
  return {
    list: (skip: number, take: number) =>
      client.artifact.findMany({
        skip,
        take,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: metadata,
      }),
    get: (id: string) =>
      client.artifact.findUnique({ where: { id }, select: metadata }),
    create: (data: {
      id: string
      filename: string
      size: number
      triangles: number
      uploadedById: string
    }) => client.artifact.create({ data, select: metadata }),
  }
}

export type ArtifactsRepository = ReturnType<typeof createArtifactsRepository>
