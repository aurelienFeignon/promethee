import { getLocales } from 'expo-localization'
import { createI18n, resolveLocale } from '@promethee/i18n'
import type { Locale } from '@promethee/i18n'

/** Language chosen in the app, else the first language of the device. */
export function initialLocale(stored: Locale | null): Locale {
  return (
    stored ??
    resolveLocale(
      getLocales()
        .map(({ languageTag }) => languageTag)
        .join(','),
    )
  )
}

export { createI18n }
