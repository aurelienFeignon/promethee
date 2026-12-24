import { useTranslation } from 'react-i18next'
import { formatQuantity } from '@promethee/api-client'
import type { InventoryUnit } from '@promethee/api-client'

/**
 * Quantity in its unit, as on the site: « 12 pièces », « 750 g ». A
 * signed change keeps its sign (« −50 g »).
 */
export function useQuantity() {
  const { t } = useTranslation('inventory')
  return (unit: InventoryUnit, value: number, signed = false) =>
    formatQuantity(t, unit, value, signed)
}
