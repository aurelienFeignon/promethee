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

/** Longest life of a read kept on the phone, renewed by each new read. */
export const cacheMaxAge = 7 * 24 * 60 * 60_000

declare module '@tanstack/react-query' {
  interface Register {
    /** `persist`: the read is kept on the phone (`offline.ts`). */
    queryMeta: { persist?: boolean }
  }
}

/**
 * Options of a read kept on the phone for 7 days at most, and in memory
 * as long (ADR 0005). Only the courses, lessons, progress, projects,
 * inventory, badges, skills, history and profile spread it: the photo, the
 * devices, the library and the reviews of other learners never do.
 */
export const kept = { gcTime: cacheMaxAge, meta: { persist: true } } as const
