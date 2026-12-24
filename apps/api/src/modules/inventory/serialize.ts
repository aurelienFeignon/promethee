import type { InventoryItem } from '@promethee/contracts'
import type { InventoryRepository } from '@promethee/database'

export type ItemRecord = NonNullable<
  Awaited<ReturnType<InventoryRepository['get']>>
>

/** An item as the API sends it, with its derived low-stock flag. */
export function serializeItem({
  createdAt,
  updatedAt,
  ...item
}: ItemRecord): InventoryItem {
  return {
    ...item,
    lowStock:
      item.lowStockThreshold !== null &&
      item.quantity <= item.lowStockThreshold,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  }
}
