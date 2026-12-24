import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ApiError, ConflictError } from '@promethee/api-client'
import type { BillOfMaterials, ProjectMaterial } from '@promethee/api-client'
import { useInvalidateInventory, useInventory } from '../inventory/useInventory'

/** Every bill of materials cached for a profile starts with this key. */
export const allMaterialsKey = (userId: string) =>
  ['project-materials', userId] as const

/** The bill of materials of a project, as cached for a profile. */
export const materialsKey = (userId: string, projectId: string) =>
  [...allMaterialsKey(userId), projectId] as const

/** Translations, API client and quantity formats of the materials. */
export function useMaterials() {
  const inventory = useInventory()
  const { t } = useTranslation(['materials', 'inventory', 'common', 'errors'])
  return { ...inventory, t }
}

/**
 * The cached bill, kept up to date from the write responses: a line
 * written replaces or joins the cache, and only a stale or missing line
 * (409, 404) reads the bill again. Writing a line never changes a stock.
 */
export function useBillCache(userId: string, projectId: string) {
  const queryClient = useQueryClient()
  const key = materialsKey(userId, projectId)
  const invalidate = () => queryClient.invalidateQueries({ queryKey: key })
  const invalidateInventory = useInvalidateInventory(userId)
  return {
    set: (bill: BillOfMaterials) => queryClient.setQueryData(key, bill),
    update: (change: (entries: ProjectMaterial[]) => ProjectMaterial[]) =>
      queryClient.setQueryData<BillOfMaterials>(
        key,
        (bill) => bill && { entries: change(bill.entries) },
      ),
    /** The line written, in place of its previous state or at the end. */
    put: (line: ProjectMaterial) =>
      queryClient.setQueryData<BillOfMaterials>(
        key,
        (bill) =>
          bill && {
            entries: bill.entries.some(({ id }) => id === line.id)
              ? bill.entries.map((entry) =>
                  entry.id === line.id ? line : entry,
                )
              : [...bill.entries, line],
          },
      ),
    invalidate,
    /** After a line write: read the bill again if it was stale. */
    settle: (error: Error | null) => {
      const missing = error instanceof ApiError && error.code === 'NOT_FOUND'
      if (missing || error instanceof ConflictError) void invalidate()
      // The item may have left the inventory: the selector reads it again.
      if (missing) void invalidateInventory()
    },
    /** After a use: the stocks of the inventory changed. */
    invalidateInventory,
  }
}
