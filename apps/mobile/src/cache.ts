import { keepPreviousData } from '@tanstack/react-query'
import type { QueryClient, QueryKey, Updater } from '@tanstack/react-query'
import type { PrivilegeCode } from '@promethee/api-client'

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
    queryMeta: {
      /** The read is kept on the phone (`offline.ts`). */
      persist?: boolean
      /**
       * Codes the read needs: a 403 on one of them drops it from memory
       * and from the phone (`privileges.ts`).
       */
      privileges?: readonly PrivilegeCode[]
    }
  }
}

type Codes = [PrivilegeCode, ...PrivilegeCode[]]

/** Options of a read that needs `privileges`, never kept on the phone. */
export const reads = (...privileges: Codes) => ({ meta: { privileges } })

/**
 * Options of a read kept on the phone for 7 days at most, and in memory
 * as long (ADR 0005), that needs `privileges`. Only the courses, lessons,
 * progress, projects, inventory, badges, skills and history spread it: the
 * photo, the devices, the library and the reviews of other learners never
 * do.
 */
export const kept = (...privileges: Codes) => ({
  gcTime: cacheMaxAge,
  meta: { persist: true, privileges },
})

/** The profile: kept too, and read by every account, without a code. */
export const keptProfile = {
  gcTime: cacheMaxAge,
  meta: { persist: true },
} as const
