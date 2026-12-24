import type {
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

const currentItem = (transaction: Prisma.TransactionClient, id: string) =>
  transaction.inventoryItem.findUnique({ where: { id } })

export function createInventoryRepository(client: PrismaClient) {
  const items = client.inventoryItem
  const find = (id: string) => items.findUnique({ where: { id } })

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
    get: find,
    /** The initial quantity, when there is one, opens the journal. */
    create: (authorId: string, { quantity, ...input }: InventoryItemData) =>
      items.create({
        data: {
          ...input,
          quantity,
          adjustments:
            quantity > 0
              ? {
                  create: {
                    itemVersion: 1,
                    delta: quantity,
                    quantityAfter: quantity,
                    reason: 'CORRECTION',
                    authorId,
                  },
                }
              : undefined,
        },
      }),
    // Every write runs in a transaction: the adapter shares one SQLite
    // connection, and only its transaction lock keeps a write from landing
    // inside another request's transaction. A write that matches no row
    // (stale version) answers CONFLICT with the current state, never 500.
    update: (id: string, { version, ...input }: InventoryItemUpdateData) =>
      client.$transaction(async (transaction) => {
        const [item] = await transaction.inventoryItem.updateManyAndReturn({
          where: { id, version },
          data: { ...input, version: { increment: 1 } },
        })
        if (item) return { item } as const
        const current = await currentItem(transaction, id)
        return current
          ? ({ reason: 'CONFLICT', current } as const)
          : ({ reason: 'NOT_FOUND' } as const)
      }),
    adjust: (
      id: string,
      authorId: string,
      { version, delta, reason, note }: InventoryAdjustmentData,
    ) =>
      client.$transaction(async (transaction) => {
        const item = await currentItem(transaction, id)
        if (!item) return { reason: 'NOT_FOUND' } as const
        if (item.version !== version)
          return { reason: 'CONFLICT', current: item } as const
        const quantity = item.quantity + delta
        if (quantity < 0)
          return { reason: 'INSUFFICIENT_STOCK', current: item } as const
        if (quantity > maxInventoryQuantity)
          return { reason: 'TOO_LARGE' } as const
        // The version in the condition keeps a write that slipped in since
        // the read from being merged: it becomes a conflict.
        const [updated] = await transaction.inventoryItem.updateManyAndReturn({
          where: { id, version },
          data: { quantity, version: { increment: 1 } },
        })
        if (!updated) {
          const current = await currentItem(transaction, id)
          return current
            ? ({ reason: 'CONFLICT', current } as const)
            : ({ reason: 'NOT_FOUND' } as const)
        }
        const adjustment = await transaction.inventoryAdjustment.create({
          data: {
            itemId: id,
            itemVersion: updated.version,
            delta,
            quantityAfter: quantity,
            reason,
            note,
            authorId,
          },
          select: adjustmentFields,
        })
        return { item: updated, adjustment: withAuthor(adjustment) } as const
      }),
    /** Deletes the version the client knows, with its journal. */
    remove: (id: string, version: number) =>
      client.$transaction(async (transaction) => {
        const { count } = await transaction.inventoryItem.deleteMany({
          where: { id, version },
        })
        if (count > 0) return { deleted: true } as const
        const current = await currentItem(transaction, id)
        return current
          ? ({ reason: 'CONFLICT', current } as const)
          : ({ reason: 'NOT_FOUND' } as const)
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
