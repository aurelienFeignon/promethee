import type {
  ConsumptionData,
  ProjectMaterialData,
  ProjectMaterialUpdateData,
} from '@promethee/contracts'
import { maxProjectMaterials } from '@promethee/contracts'
import type { Prisma, PrismaClient } from '../generated/prisma/client.js'
import { applyAdjustment } from './inventory.js'

const materialFields = {
  id: true,
  quantity: true,
  note: true,
  version: true,
  item: true,
} as const

type Reader = Pick<Prisma.TransactionClient, 'projectMaterial'>

const lineOrder = [{ createdAt: 'asc' }, { id: 'asc' }] as const

/** The project with the fields selected, or null when it does not exist. */
const findProject = <S extends Prisma.ProjectSelect>(
  reader: Pick<Prisma.TransactionClient, 'project'>,
  id: string,
  select: S,
) => reader.project.findUnique({ where: { id }, select })

const findLine = (reader: Reader, projectId: string, id: string) =>
  reader.projectMaterial.findFirst({
    where: { id, projectId },
    select: materialFields,
  })

/** The bill of a project, in the order its lines were added. */
const listLines = (reader: Reader, projectId: string) =>
  reader.projectMaterial.findMany({
    where: { projectId },
    select: materialFields,
    orderBy: [...lineOrder],
    take: maxProjectMaterials,
  })

/** After a versioned write that matched nothing: stale or gone. */
async function conflictOrMissing(
  reader: Reader,
  projectId: string,
  id: string,
) {
  const current = await findLine(reader, projectId, id)
  return current
    ? ({ reason: 'CONFLICT', current } as const)
    : ({ reason: 'NOT_FOUND' } as const)
}

/**
 * Bills of materials of the projects, linked to the shared inventory. Every
 * write runs in a transaction: queries are queued by `serializeWrites`, so
 * none runs inside another request's transaction.
 */
export function createMaterialsRepository(client: PrismaClient) {
  return {
    /** The bill, or null when the project does not exist. */
    list: async (projectId: string) =>
      (
        await findProject(client, projectId, {
          materials: {
            select: materialFields,
            orderBy: [...lineOrder],
            take: maxProjectMaterials,
          },
        })
      )?.materials ?? null,
    /** A line per item: adding an item already listed returns that line. */
    add: (projectId: string, { itemId, quantity, note }: ProjectMaterialData) =>
      client.$transaction(async (transaction) => {
        const [project, item, existing, count] = await Promise.all([
          findProject(transaction, projectId, { id: true }),
          transaction.inventoryItem.findUnique({
            where: { id: itemId },
            select: { id: true },
          }),
          transaction.projectMaterial.findUnique({
            where: { projectId_itemId: { projectId, itemId } },
            select: materialFields,
          }),
          transaction.projectMaterial.count({ where: { projectId } }),
        ])
        if (!project || !item) return { reason: 'NOT_FOUND' } as const
        if (existing) return { reason: 'CONFLICT', current: existing } as const
        if (count >= maxProjectMaterials) return { reason: 'LIMIT' } as const
        const material = await transaction.projectMaterial.create({
          data: { projectId, itemId, quantity, note },
          select: materialFields,
        })
        return { material } as const
      }),
    update: (
      projectId: string,
      id: string,
      { version, quantity, note }: ProjectMaterialUpdateData,
    ) =>
      client.$transaction(async (transaction) => {
        const { count } = await transaction.projectMaterial.updateMany({
          where: { id, projectId, version },
          data: { quantity, note, version: { increment: 1 } },
        })
        if (count === 0) return conflictOrMissing(transaction, projectId, id)
        const material = await findLine(transaction, projectId, id)
        return { material: material! } as const
      }),
    /** Removes the version the client knows; the item stays in stock. */
    remove: (projectId: string, id: string, version: number) =>
      client.$transaction(async (transaction) => {
        const { count } = await transaction.projectMaterial.deleteMany({
          where: { id, projectId, version },
        })
        return count > 0
          ? ({ deleted: true } as const)
          : conflictOrMissing(transaction, projectId, id)
      }),
    /**
     * Uses the planned quantity of the chosen lines, all or nothing: one
     * `USE` adjustment per item, signed by the author and noted with
     * `note`. Stale versions refuse it with the current bill; a stock that
     * does not cover a line refuses it with the shortages.
     */
    consume: (
      projectId: string,
      authorId: string,
      { materials }: ConsumptionData,
      note: (project: { title: string }) => string,
    ) =>
      client.$transaction(async (transaction) => {
        const project = await findProject(transaction, projectId, {
          title: true,
        })
        if (!project) return { reason: 'NOT_FOUND' } as const
        const lines = await transaction.projectMaterial.findMany({
          where: { projectId, id: { in: materials.map(({ id }) => id) } },
          select: materialFields,
        })
        const byId = new Map(lines.map((line) => [line.id, line]))
        const chosen = materials.map(({ id, version, itemVersion }) => {
          const line = byId.get(id)
          return line?.version === version && line.item.version === itemVersion
            ? line
            : null
        })
        if (chosen.includes(null))
          return {
            reason: 'CONFLICT',
            current: await listLines(transaction, projectId),
          } as const
        const checked = chosen.filter((line) => line !== null)
        const shortages = checked.filter(
          ({ item, quantity }) => item.quantity < quantity,
        )
        if (shortages.length > 0)
          return { reason: 'INSUFFICIENT_STOCK', shortages } as const
        const text = note(project)
        for (const { item, quantity } of checked) {
          // The versions and stocks were just checked in this transaction:
          // a refusal here would be a bug, and undoes the whole use.
          const used = await applyAdjustment(
            transaction,
            item,
            -quantity,
            'USE',
            text,
            authorId,
          )
          if (!used) throw new Error(`Stock of ${item.id} changed mid-use`)
        }
        return { materials: await listLines(transaction, projectId) } as const
      }),
  }
}

export type MaterialsRepository = ReturnType<typeof createMaterialsRepository>
