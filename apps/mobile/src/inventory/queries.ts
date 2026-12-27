import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { errorCode } from '@promethee/api-client'
import type {
  InventoryFilters,
  InventoryItem,
  InventoryItemInput,
} from '@promethee/api-client'
import { conflictCurrent } from '../api'
import { kept, paged } from '../cache'
import type { MobileClient } from '../api'
import { useExclusive } from '../exclusive'
import { foreground } from '../focus'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'

type ItemPage = Awaited<ReturnType<MobileClient['listInventory']>>
type Adjustment = Parameters<MobileClient['adjustInventoryItem']>[1]
type ItemUpdate = Parameters<MobileClient['updateInventoryItem']>[1]

/**
 * Queries of the shared stock of the workshop, with the keys of the site
 * (`apps/web/src/features/inventory`). Like the projects, the stock changes
 * from other accounts: it is never kept fresh, and a list, a journal or an
 * item is read again whenever it shows.
 */
export const inventoryKey = (userId: string) => ['inventory', userId]
/** The item selector of the project materials, read apart from the lists. */
export const inventoryPickerKey = (userId: string) => [
  'inventory-picker',
  userId,
]
/** An item, for its page. */
export const itemKey = (userId: string, itemId: string) => [
  'inventory-item',
  userId,
  itemId,
]

/**
 * Reads the item selector again after a change of the stocks. The lists,
 * journals and items are never fresh: they are read again when they show.
 */
export const staleInventory = (queryClient: QueryClient, userId: string) =>
  queryClient.invalidateQueries({ queryKey: inventoryPickerKey(userId) })

/** Replaces an item in the cached lists, or removes it with `null`. */
function putInLists(
  queryClient: QueryClient,
  userId: string,
  id: string,
  item: InventoryItem | null,
) {
  queryClient.setQueriesData<ItemPage>(
    { queryKey: [...inventoryKey(userId), 'list'] },
    (page) =>
      page?.entries.some((entry) => entry.id === id)
        ? {
            ...page,
            entries: page.entries.flatMap((entry) =>
              entry.id !== id ? [entry] : item ? [item] : [],
            ),
          }
        : page,
  )
}

/**
 * Opens the page of an item. The state just read in a list or a bill
 * shows at once, while the page reads the item again.
 */
export function useOpenItem({ userId }: Learner, navigate: Navigate) {
  const queryClient = useQueryClient()
  return (item: InventoryItem) => {
    queryClient.setQueryData(itemKey(userId, item.id), item)
    navigate({ name: 'inventoryItem', itemId: item.id })
  }
}

/** A page of the inventory, filtered. */
export function useInventoryList(
  { client, userId }: Learner,
  page: number,
  filters: InventoryFilters,
) {
  return useQuery({
    queryKey: [...inventoryKey(userId), 'list', page, filters],
    ...kept('inventory.read'),
    queryFn: ({ signal }) => client.listInventory(page, filters, signal),
    ...paged,
    ...foreground,
  })
}

/** An item, read on its page; a 404 tells it is gone. */
export function useInventoryItem({ client, userId }: Learner, itemId: string) {
  return useQuery({
    queryKey: itemKey(userId, itemId),
    ...kept('inventory.read'),
    queryFn: ({ signal }) => client.getInventoryItem(itemId, signal),
    ...foreground,
  })
}

/** Journal of an item, newest first, page by page. */
export function useItemHistory(
  { client, userId }: Learner,
  itemId: string,
  page: number,
) {
  return useQuery({
    queryKey: [...inventoryKey(userId), 'history', itemId, page],
    ...kept('inventory.read'),
    queryFn: ({ signal }) =>
      client.listInventoryAdjustments(itemId, page, signal),
    ...foreground,
  })
}

/** Creates an item, then keeps it for its page, which opens. */
export function useCreateItem({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: (payload: InventoryItemInput) =>
        client.createInventoryItem(payload),
      onSuccess: (item) =>
        queryClient.setQueryData(itemKey(userId, item.id), item),
    }),
  )
}

/**
 * The writes of an item: its metadata, its stock and its deletion. Each
 * carries the version shown. The item returned takes its place on its
 * page and in the lists, and so does the newer state of a 409, which the
 * page then shows; nothing is read again. An item another account deleted
 * leaves the lists.
 */
export function useItemWrites({ client, userId }: Learner, itemId: string) {
  const queryClient = useQueryClient()
  const store = (item: InventoryItem) => {
    queryClient.setQueryData(itemKey(userId, item.id), item)
    putInLists(queryClient, userId, item.id, item)
  }
  const onError = (error: Error) => {
    const current = conflictCurrent<InventoryItem>(error)
    if (current) store(current)
    if (errorCode(error) === 'NOT_FOUND')
      putInLists(queryClient, userId, itemId, null)
  }
  const update = useExclusive(
    useMutation({
      mutationFn: (payload: ItemUpdate) =>
        client.updateInventoryItem(itemId, payload),
      onSuccess: store,
      onError,
    }),
  )
  const adjust = useExclusive(
    useMutation({
      mutationFn: (payload: Adjustment) =>
        client.adjustInventoryItem(itemId, payload),
      onSuccess: ({ item }) => store(item),
      onError,
    }),
  )
  const remove = useExclusive(
    useMutation({
      mutationFn: (version: number) =>
        client.deleteInventoryItem(itemId, version),
      onSuccess() {
        putInLists(queryClient, userId, itemId, null)
        // Coming back to its page reads it, and tells it is gone.
        queryClient.removeQueries({ queryKey: itemKey(userId, itemId) })
      },
      onError,
    }),
  )
  return { update, adjust, remove }
}
