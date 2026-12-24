import type {
  InventoryAdjustmentData,
  InventoryFilters,
  InventoryItemData,
  InventoryItemUpdateData,
} from '@promethee/contracts'
import { maxInventoryQuantity } from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'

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
    async update(id: string, { version, ...input }: InventoryItemUpdateData) {
      const [item] = await items.updateManyAndReturn({
        where: { id, version },
        data: { ...input, version: { increment: 1 } },
      })
      if (item) return { item } as const
      // Tell a stale version from a missing item.
      const current = await find(id)
      return current
        ? ({ reason: 'CONFLICT', current } as const)
        : ({ reason: 'NOT_FOUND' } as const)
    },
    async adjust(
      id: string,
      authorId: string,
      { version, delta, reason, note }: InventoryAdjustmentData,
    ) {
      return client.$transaction(async (transaction) => {
        const item = await transaction.inventoryItem.findUnique({
          where: { id },
        })
        if (!item) return { reason: 'NOT_FOUND' } as const
        if (item.version !== version)
          return { reason: 'CONFLICT', current: item } as const
        const quantity = item.quantity + delta
        if (quantity < 0)
          return { reason: 'INSUFFICIENT_STOCK', current: item } as const
        if (quantity > maxInventoryQuantity)
          return { reason: 'TOO_LARGE' } as const
        // SQLite runs one write transaction at a time; the version in the
        // condition still makes any concurrent write fail instead of merging.
        const updated = await transaction.inventoryItem.update({
          where: { id, version },
          data: { quantity, version: { increment: 1 } },
        })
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
      })
    },
    remove: (id: string) => items.deleteMany({ where: { id } }),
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
