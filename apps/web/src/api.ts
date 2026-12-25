import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'

/** API client of the page, in the interface language of each request. */
export function useApiClient() {
  const { i18n } = useTranslation()
  return useMemo(
    () =>
      createApiClient({
        getLanguage: () => resolveLocale(i18n.resolvedLanguage),
      }),
    [i18n],
  )
}
