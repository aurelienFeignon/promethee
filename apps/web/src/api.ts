import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient, infoKey } from '@promethee/api-client'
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

/**
 * What the server says of itself, in the interface language: the home
 * page shows it, the keyring reads whether the assistant may run.
 */
export function useInfo() {
  const { i18n } = useTranslation()
  const client = useApiClient()
  return useQuery({
    queryKey: [...infoKey, resolveLocale(i18n.resolvedLanguage)],
    queryFn: ({ signal }) => client.getInfo(signal),
    retry: false,
  })
}
