import type {
  AdjustmentReason,
  InventoryAdjustmentData,
  InventoryFilters,
  InventoryItemData,
  InventoryItemUpdateData,
} from '@promethee/contracts'
import { maxInventoryQuantity } from '@promethee/contracts'
import type { Prisma, PrismaClient } from '../generated/prisma/client.js'

const adjustmentFields = {
  id: true,
  delta: true,
  quantityAfter: true,
  reason: true,
  note: true,
  createdAt: true,
  author: { select: { displayName: true } },
} as const

/** The author's name, or null once the profile has been deleted. */
function withAuthor<T extends { author: { displayName: string } | null }>({
  author,
  ...adjustment
}: T) {
  return { ...adjustment, author: author?.displayName ?? null }
}

type Reader = Pick<Prisma.TransactionClient, 'inventoryItem'>

const find = (reader: Reader, id: string) =>
  reader.inventoryItem.findUnique({ where: { id } })

/** After a versioned write that matched nothing: stale or gone. */
async function conflictOrMissing(reader: Reader, id: string) {
  const current = await find(reader, id)
  return current
    ? ({ reason: 'CONFLICT', current } as const)
    : ({ reason: 'NOT_FOUND' } as const)
}

/**
 * The only write of the journal: changes the stock of the version given,
 * within the bounds of a stock, and records the adjustment that explains
 * it. Null when the version is stale or the bounds refuse the change.
 */
export async function applyAdjustment(
  transaction: Prisma.TransactionClient,
  item: { id: string; version: number },
  delta: number,
  reason: AdjustmentReason,
  note: string | null,
  authorId: string,
) {
  const [written] = await transaction.inventoryItem.updateManyAndReturn({
    where: {
      id: item.id,
      version: item.version,
      quantity: { gte: -delta, lte: maxInventoryQuantity - delta },
    },
    data: { quantity: { increment: delta }, version: { increment: 1 } },
  })
  if (!written) return null
  const adjustment = await transaction.inventoryAdjustment.create({
    data: {
      itemId: item.id,
      itemVersion: written.version,
      delta,
      quantityAfter: written.quantity,
      reason,
      note,
      authorId,
    },
    select: adjustmentFields,
  })
  return { item: written, adjustment: withAuthor(adjustment) }
}

export function createInventoryRepository(client: PrismaClient) {
  const items = client.inventoryItem

  // Queries are queued by `serializeWrites`: none runs inside another
  // request's transaction.
  return {
    list(
      { category, lowStock, search }: InventoryFilters,
      skip: number,
      take: number,
    ) {
      const where = {
        category,
        // LIKE: case-insensitive for ASCII letters in SQLite.
        name: search ? { contains: search } : undefined,
        // A null threshold never matches: the alert is disabled.
        quantity: lowStock
          ? { lte: items.fields.lowStockThreshold }
          : undefined,
      }
      return items.findMany({
        where,
        skip,
        take,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      })
    },
    get: (id: string) => find(client, id),
    /** The initial quantity, when there is one, opens the journal. */
    create: (authorId: string, input: InventoryItemData) =>
      items.create({
        data: {
          ...input,
          adjustments:
            input.quantity > 0
              ? {
                  create: {
                    itemVersion: 1,
                    delta: input.quantity,
                    quantityAfter: input.quantity,
                    reason: 'CORRECTION',
                    authorId,
                  },
                }
              : undefined,
        },
      }),
    // A refused write reads the item in the same transaction, which tells
    // the state that refused it.
    update: (id: string, { version, ...input }: InventoryItemUpdateData) =>
      client.$transaction(async (transaction) => {
        const [item] = await transaction.inventoryItem.updateManyAndReturn({
          where: { id, version },
          data: { ...input, version: { increment: 1 } },
        })
        return item ? ({ item } as const) : conflictOrMissing(transaction, id)
      }),
    adjust: (
      id: string,
      authorId: string,
      { version, delta, reason, note }: InventoryAdjustmentData,
    ) =>
      client.$transaction(async (transaction) => {
        const written = await applyAdjustment(
          transaction,
          { id, version },
          delta,
          reason,
          note,
          authorId,
        )
        if (written) return written
        // Only a refused write reads the item, to tell why.
        const current = await find(transaction, id)
        if (!current) return { reason: 'NOT_FOUND' } as const
        if (current.version !== version)
          return { reason: 'CONFLICT', current } as const
        if (current.quantity + delta < 0)
          return { reason: 'INSUFFICIENT_STOCK', current } as const
        return { reason: 'TOO_LARGE' } as const
      }),
    /**
     * Deletes the version the client knows, with its journal. An item that
     * a bill of materials uses stays: `IN_USE` tells how many projects.
     */
    remove: (id: string, version: number) =>
      client.$transaction(async (transaction) => {
        const { count } = await transaction.inventoryItem.deleteMany({
          where: { id, version, materials: { none: {} } },
        })
        if (count > 0) return { deleted: true } as const
        const projects = await transaction.projectMaterial.count({
          where: { itemId: id, item: { version } },
        })
        return projects > 0
          ? ({ reason: 'IN_USE', projects } as const)
          : conflictOrMissing(transaction, id)
      }),
    /** Newest first: the item version orders adjustments of the same instant. */
    history: async (itemId: string, skip: number, take: number) =>
      (
        await client.inventoryAdjustment.findMany({
          where: { itemId },
          skip,
          take,
          orderBy: { itemVersion: 'desc' },
          select: adjustmentFields,
        })
      ).map(withAuthor),
  }
}

export type InventoryRepository = ReturnType<typeof createInventoryRepository>
