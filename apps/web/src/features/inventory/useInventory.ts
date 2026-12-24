import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import type { InventoryUnit } from '@promethee/api-client'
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

/** Every query of the inventory starts with this key. */
export const inventoryKey = (userId: string) => ['inventory', userId] as const
