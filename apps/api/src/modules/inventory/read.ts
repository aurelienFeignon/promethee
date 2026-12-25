import type { InventoryCategory, InventoryItem } from '@promethee/contracts'
import type { InventoryRepository } from '@promethee/database'
import { serializeItem } from './serialize.js'

/** Filters of the inventory list, validated by the caller. */
export interface ItemFilters {
  category?: InventoryCategory
  lowStock: boolean
  search?: string
}

/**
 * A page of the shared inventory, by name: the route `GET /inventory` and
 * the assistant's `inventory_search` both read it here, each with its own
 * page size.
 */
export async function listItems(
  repository: Pick<InventoryRepository, 'list'>,
  filters: ItemFilters,
  { page, size }: { page: number; size: number },
): Promise<{ entries: InventoryItem[]; hasMore: boolean }> {
  const records = await repository.list(filters, (page - 1) * size, size + 1)
  return {
    entries: records.slice(0, size).map(serializeItem),
    hasMore: records.length > size,
  }
}
