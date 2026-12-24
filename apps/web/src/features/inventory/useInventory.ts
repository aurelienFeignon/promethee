import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import type { InventoryItem, InventoryUnit } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useVersionedWrite } from '../../components/useVersionedWrite'

/** Translations, API client and quantity formats of the inventory. */
export function useInventory() {
  const { t, i18n } = useTranslation(['inventory', 'common', 'errors'])
  const language = resolveLocale(i18n.resolvedLanguage)
  /** "12 pièces", "750 g"; a signed change keeps its sign ("−50 g"). */
  const quantity = (unit: InventoryUnit, value: number, signed = false) => {
    const text = t(`inventory:quantity${unit}`, { count: Math.abs(value) })
    if (!signed) return text
    return `${value < 0 ? '−' : '+'}${text}`
  }
  return {
    t,
    language,
    quantity,
    client: createApiClient({ getLanguage: () => language }),
  }
}

/** Every query of the inventory starts with this key. */
export const inventoryKey = (userId: string) => ['inventory', userId] as const

/** The item selector of the project materials, read apart from the lists. */
export const inventoryPickerKey = (userId: string) =>
  ['inventory-picker', userId] as const

/** The lists and the item selector, read again after a stock change. */
export const inventoryKeys = (userId: string) => [
  inventoryKey(userId),
  inventoryPickerKey(userId),
]

/** Reads the lists and the item selector again after a stock change. */
export function useInvalidateInventory(userId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      inventoryKeys(userId).map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    )
}

/**
 * A write of the inventory: a versioned write whose newer state is an
 * item. Every write refreshes the lists, whatever its outcome.
 */
export function useInventoryWrite<T, V = void>({
  userId,
  write,
  onSuccess,
  onConflict,
}: {
  userId: string
  write: (variables: V) => Promise<T>
  onSuccess: (result: T) => void
  onConflict?: (current: InventoryItem) => void
}) {
  const invalidate = useInvalidateInventory(userId)
  return useVersionedWrite<T, V, InventoryItem>({
    write,
    onSuccess,
    onConflict,
    onSettled: invalidate,
  })
}
