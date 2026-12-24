import { useLanguage } from './learning/queries'

/**
 * Formats the ISO dates of the API in the interface language, as the site:
 * the medium date by default.
 */
export function useDate(
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
) {
  const format = new Intl.DateTimeFormat(useLanguage(), options)
  return (iso: string) => format.format(new Date(iso))
}
