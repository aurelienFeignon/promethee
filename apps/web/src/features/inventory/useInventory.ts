import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ConflictError, createApiClient } from '@promethee/api-client'
import type { InventoryItem, InventoryUnit } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'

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

/** Delay before a search typed in a field reaches the API. */
export const searchDelayMs = 300

/** Every query of the inventory starts with this key. */
export const inventoryKey = (userId: string) => ['inventory', userId] as const

/**
 * A write of the inventory. A 409 keeps the newer state of the item in
 * `current`, which the dialog shows before the person writes again; the
 * conflict notice lasts until the next attempt. Every write refreshes the
 * lists, whatever its outcome.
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
}): {
  mutation: UseMutationResult<T, Error, V>
  current: InventoryItem | null
  conflict: boolean
  error: Error | null
} {
  const queryClient = useQueryClient()
  const [current, setCurrent] = useState<InventoryItem | null>(null)
  const mutation = useMutation({
    mutationFn: write,
    onSuccess,
    onError(error) {
      if (!(error instanceof ConflictError)) return
      // The client checked it against the conflict schema of the route.
      const item = error.current as InventoryItem
      setCurrent(item)
      onConflict?.(item)
    },
    onSettled() {
      void queryClient.invalidateQueries({ queryKey: inventoryKey(userId) })
    },
  })
  const conflict = mutation.error instanceof ConflictError
  return {
    mutation,
    current,
    conflict,
    /** Errors other than the conflict, for `QueryState`. */
    error: conflict ? null : mutation.error,
  }
}
