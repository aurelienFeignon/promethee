import { keepPreviousData } from '@tanstack/react-query'
import type { QueryClient, QueryKey, Updater } from '@tanstack/react-query'

/**
 * Writes the answer of a write in the cache, once any read in flight is
 * cancelled: an older answer would not overwrite it.
 */
export async function editCache<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  update: Updater<T | undefined, T | undefined>,
) {
  await queryClient.cancelQueries({ queryKey })
  queryClient.setQueryData<T>(queryKey, update)
}

/**
 * Options of a paged or filtered list: the previous results stay shown
 * while the next ones load, without flashing.
 */
export const paged = { placeholderData: keepPreviousData } as const
