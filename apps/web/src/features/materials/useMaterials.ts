import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { inventoryKey, useInventory } from '../inventory/useInventory'

/** The bill of materials of a project, as cached for a profile. */
export const materialsKey = (userId: string, projectId: string) =>
  ['project-materials', userId, projectId] as const

/** Translations, API client and quantity formats of the materials. */
export function useMaterials() {
  const inventory = useInventory()
  const { t } = useTranslation(['materials', 'inventory', 'common', 'errors'])
  return { ...inventory, t }
}

/**
 * Reads the bill and the inventory again after a write, whatever its
 * outcome: both show the same stock.
 */
export function useRefreshMaterials(userId: string, projectId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: materialsKey(userId, projectId),
      }),
      queryClient.invalidateQueries({ queryKey: inventoryKey(userId) }),
    ])
}

/** Parses a planned quantity: a whole number from 1, or null. */
export function plannedQuantity(text: string, max: number) {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= 1 && value <= max ? value : null
}
