import { meshCheckSchema } from '@promethee/contracts'
import type { MeshCheck } from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'

export const artifactMetadata = {
  id: true,
  filename: true,
  size: true,
  triangles: true,
  createdAt: true,
  uploadedBy: { select: { displayName: true } },
} as const

const meshColumns = {
  meshCheck: true,
  meshTriangles: true,
  meshCheckReason: true,
  meshSizeX: true,
  meshSizeY: true,
  meshSizeZ: true,
} as const

/** The columns of a verdict of the two blocking checks of T7. */
function meshData(check: MeshCheck) {
  const size = 'size' in check ? check.size : null
  return {
    meshCheck: check.ok ? 'OK' : check.code,
    meshTriangles: check.ok ? check.triangles : null,
    // The schema reads at most 200 characters: a longer status of
    // `manifold-3d` would make the verdict unreadable, checked again.
    meshCheckReason: 'reason' in check ? check.reason.slice(0, 200) : null,
    meshSizeX: size?.[0] ?? null,
    meshSizeY: size?.[1] ?? null,
    meshSizeZ: size?.[2] ?? null,
  }
}

/**
 * The verdict kept on a file, null before any check. A row that no longer
 * reads as a verdict counts as none: the file is checked again.
 */
function meshCheckOf(
  row: Record<keyof typeof meshColumns, string | number | null>,
): MeshCheck | null {
  if (row.meshCheck === null) return null
  const size = [row.meshSizeX, row.meshSizeY, row.meshSizeZ]
  const parsed = meshCheckSchema.safeParse({
    ok: row.meshCheck === 'OK',
    ...(row.meshCheck === 'OK'
      ? { triangles: row.meshTriangles }
      : { code: row.meshCheck }),
    ...(row.meshCheckReason !== null && { reason: row.meshCheckReason }),
    ...(size.every((value) => value !== null) && { size }),
  })
  return parsed.success ? parsed.data : null
}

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
    /**
     * Keeps a file; `check`, when the API checked it on upload (the
     * templates of T7), is its verdict.
     */
    create: (
      data: {
        id: string
        filename: string
        size: number
        triangles: number
        uploadedById: string
      },
      check?: MeshCheck,
    ) =>
      client.artifact.create({
        data: { ...data, ...(check && meshData(check)) },
        select: artifactMetadata,
      }),
    /** The verdict of the two blocking checks kept on a file (T8). */
    async meshCheck(id: string) {
      const row = await client.artifact.findUnique({
        where: { id },
        select: meshColumns,
      })
      return row && meshCheckOf(row)
    },
    /** Keeps the verdict of a file: a file never changes. */
    recordMeshCheck: async (id: string, check: MeshCheck) => {
      await client.artifact.updateMany({ where: { id }, data: meshData(check) })
    },
  }
}

export type ArtifactsRepository = ReturnType<typeof createArtifactsRepository>
