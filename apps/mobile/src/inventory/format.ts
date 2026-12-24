import { useTranslation } from 'react-i18next'
import type { InventoryUnit } from '@promethee/api-client'

/**
 * Quantity in its unit, as on the site: « 12 pièces », « 750 g ». A
 * signed change keeps its sign (« −50 g »).
 */
export function useQuantity() {
  const { t } = useTranslation('inventory')
  return (unit: InventoryUnit, value: number, signed = false) => {
    const text = t(`quantity${unit}`, { count: Math.abs(value) })
    if (!signed) return text
    return `${value < 0 ? '−' : '+'}${text}`
  }
}

/** A whole number typed in a field, from `min` to `max`; null otherwise. */
export function parseWholeNumber(text: string, min: number, max: number) {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= min && value <= max ? value : null
}
