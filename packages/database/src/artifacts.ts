import type { PrismaClient } from '../generated/prisma/client.js'

export const artifactMetadata = {
  id: true,
  filename: true,
  size: true,
  triangles: true,
  createdAt: true,
  uploadedBy: { select: { displayName: true } },
} as const

export function createArtifactsRepository(client: PrismaClient) {
  return {
    list: (skip: number, take: number, uploadedById?: string) =>
      client.artifact.findMany({
        where: uploadedById ? { uploadedById } : {},
        skip,
        take,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: artifactMetadata,
      }),
    get: (id: string) =>
      client.artifact.findUnique({ where: { id }, select: artifactMetadata }),
    create: (data: {
      id: string
      filename: string
      size: number
      triangles: number
      uploadedById: string
    }) => client.artifact.create({ data, select: artifactMetadata }),
  }
}

export type ArtifactsRepository = ReturnType<typeof createArtifactsRepository>
