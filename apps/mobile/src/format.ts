import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatQuantity } from '@promethee/api-client'
import type { InventoryUnit } from '@promethee/api-client'
import { useLanguage } from './learning/queries'

/**
 * Formats the ISO dates of the API in the interface language, as the site:
 * the medium date, with the short time when `withTime`.
 */
export function useDate(withTime = false) {
  const language = useLanguage()
  const format = useMemo(
    () =>
      new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        ...(withTime && { timeStyle: 'short' }),
      }),
    [language, withTime],
  )
  return (iso: string) => format.format(new Date(iso))
}

/**
 * Quantity in its unit, as on the site: « 12 pièces », « 750 g ». A
 * signed change keeps its sign (« −50 g »).
 */
export function useQuantity() {
  const { t } = useTranslation('inventory')
  return (unit: InventoryUnit, value: number, signed = false) =>
    formatQuantity(t, unit, value, signed)
}
