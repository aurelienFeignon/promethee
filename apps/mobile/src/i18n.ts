import { getLocales } from 'expo-localization'
import { useTranslation } from 'react-i18next'
import { resolveLocale } from '@promethee/i18n'
import type { Locale } from '@promethee/i18n'
import { saveLanguage } from './storage'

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

/** Switches the interface language and keeps it for the next launch. */
export function useChangeLanguage() {
  const { i18n } = useTranslation()
  return (language: string) => {
    const locale = resolveLocale(language)
    void saveLanguage(locale)
    void i18n.changeLanguage(locale)
  }
}
