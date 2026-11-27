export const locales = ['fr', 'en'] as const
export type Locale = (typeof locales)[number]
export const fallbackLocale: Locale = 'fr'

export function resolveLocale(value: string | undefined): Locale {
  const preferences = (value ?? '')
    .split(',')
    .map((item) => {
      const [tag, quality] = item.trim().toLowerCase().split(';')
      return {
        base: tag?.split('-')[0],
        weight: quality ? Number(quality.trim().replace(/^q=/, '')) : 1,
      }
    })
    .filter(({ weight }) => weight > 0 && weight <= 1)
  preferences.sort((a, b) => b.weight - a.weight)
  for (const { base } of preferences) {
    const locale = locales.find((supported) => supported === base)
    if (locale) return locale
  }
  return fallbackLocale
}

export function formatNumber(
  value: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions,
) {
  return new Intl.NumberFormat(locale, options).format(value)
}

export function formatDate(
  value: Date,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat(locale, options).format(value)
}
