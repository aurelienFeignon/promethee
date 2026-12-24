import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { ConflictError, errorCode } from '@promethee/api-client'
import type {
  InventoryFilters,
  InventoryItem,
  InventoryItemInput,
} from '@promethee/api-client'
import type { MobileClient } from '../api'
import { useExclusive } from '../exclusive'
import { shared } from '../focus'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'

type ItemPage = Awaited<ReturnType<MobileClient['listInventory']>>
type Adjustment = Parameters<MobileClient['adjustInventoryItem']>[1]
type ItemUpdate = Parameters<MobileClient['updateInventoryItem']>[1]

/**
 * Queries of the shared stock of the workshop, with the keys of the site
 * (`apps/web/src/features/inventory`). Like the projects, the stock changes
 * from other accounts: it is never kept fresh.
 */
export const inventoryKey = (userId: string) => ['inventory', userId]
/** The item selector of the project materials, read apart from the lists. */
export const inventoryPickerKey = (userId: string) => [
  'inventory-picker',
  userId,
]
/**
 * An item, as last read in a list or a bill, or as a write returned it. The
 * API reads items by list only: the page of an item shows this state.
 */
export const itemKey = (userId: string, itemId: string) => [
  'inventory-item',
  userId,
  itemId,
]

/** Keeps the newest known state of an item, for its page. */
export function keepItem(
  queryClient: QueryClient,
  userId: string,
  item: InventoryItem,
) {
  queryClient.setQueryData<InventoryItem>(itemKey(userId, item.id), (known) =>
    known && known.version > item.version ? known : item,
  )
}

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
      page && {
        ...page,
        entries: page.entries.flatMap((entry) =>
          entry.id !== id ? [entry] : item ? [item] : [],
        ),
      },
  )
}

/** Marks the item selector stale: a stock or a name changed. */
const stalePicker = (queryClient: QueryClient, userId: string) =>
  queryClient.invalidateQueries({
    queryKey: inventoryPickerKey(userId),
    refetchType: 'none',
  })

/** Opens the page of an item, with the state just read. */
export function useOpenItem({ userId }: Learner, navigate: Navigate) {
  const queryClient = useQueryClient()
  return (item: InventoryItem) => {
    keepItem(queryClient, userId, item)
    navigate({ name: 'inventoryItem', itemId: item.id })
  }
}

/** A page of the inventory, filtered; each item read is kept for its page. */
export function useInventoryList(
  { client, userId }: Learner,
  page: number,
  filters: InventoryFilters,
) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: [...inventoryKey(userId), 'list', page, filters],
    queryFn: async ({ signal }) => {
      const list = await client.listInventory(page, filters, signal)
      for (const item of list.entries) keepItem(queryClient, userId, item)
      return list
    },
    // The previous results stay while a filter loads, without flashing.
    placeholderData: keepPreviousData,
    ...shared,
  })
}

/** The newest known state of an item, from the cache only. */
export function useInventoryItem({ userId }: Learner, itemId: string) {
  return useQuery<InventoryItem>({
    queryKey: itemKey(userId, itemId),
    queryFn: skipToken,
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
    queryFn: ({ signal }) =>
      client.listInventoryAdjustments(itemId, page, signal),
    ...shared,
  })
}

/** Creates an item, then keeps it for its page; the lists are read when shown. */
export function useCreateItem({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: (payload: InventoryItemInput) =>
        client.createInventoryItem(payload),
      onSuccess(item) {
        keepItem(queryClient, userId, item)
        void queryClient.invalidateQueries({
          queryKey: inventoryKey(userId),
          refetchType: 'none',
        })
        void stalePicker(queryClient, userId)
      },
    }),
  )
}

/**
 * The writes of an item: its metadata, its stock and its deletion. Each
 * carries the version shown. The item returned takes its place in the
 * cache, and so does the newer state of a 409, which the page then shows;
 * nothing is read again. An item another account deleted leaves the lists.
 */
export function useItemWrites({ client, userId }: Learner, itemId: string) {
  const queryClient = useQueryClient()
  const store = (item: InventoryItem) => {
    keepItem(queryClient, userId, item)
    putInLists(queryClient, userId, item.id, item)
    void stalePicker(queryClient, userId)
  }
  const onError = (error: Error) => {
    const current = conflictItem(error)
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
      onSuccess({ item }) {
        store(item)
        // The journal gains its newest entry.
        void queryClient.invalidateQueries({
          queryKey: [...inventoryKey(userId), 'history', itemId],
        })
      },
      onError,
    }),
  )
  const remove = useExclusive(
    useMutation({
      mutationFn: (version: number) =>
        client.deleteInventoryItem(itemId, version),
      onSuccess() {
        putInLists(queryClient, userId, itemId, null)
        // Coming back to its page tells it is gone.
        queryClient.removeQueries({ queryKey: itemKey(userId, itemId) })
        void stalePicker(queryClient, userId)
      },
      onError,
    }),
  )
  return { update, adjust, remove }
}

/** Newer state of an item sent back with a 409, if any. */
export function conflictItem(error: unknown): InventoryItem | null {
  // The client checked it against the conflict schema of the route.
  return error instanceof ConflictError
    ? (error.current as InventoryItem)
    : null
}
