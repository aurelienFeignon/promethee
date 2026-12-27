import type { TFunction } from 'i18next'
import { sheetPlainText, sizeOf } from '@promethee/api-client'
import type { PrintSlip, Quote } from '@promethee/api-client'
import { printSlipSheet } from '@promethee/api-client/print-slip-sheet'

/** A slip whose file passed both checks. */
export type CheckedSlip = PrintSlip & {
  check: Extract<PrintSlip['check'], { ok: true }>
}

/**
 * The slip as plain text, for the share of the phone: its title, then the
 * same titles and quotes in the same order as on the screen and on the
 * site, and the link of the page that prints it. Only for a file that
 * passed both checks: a refused one has no slip.
 */
export function printSlipText({
  t,
  locale,
  slip,
  adult,
  url,
}: {
  t: TFunction
  locale: 'fr' | 'en'
  slip: CheckedSlip
  adult: boolean
  url: string
}) {
  const list = (quotes: readonly Quote[], ordered = false) =>
    quotes
      .map((quote, index) => {
        const [first, ...rest] = sheetPlainText(quote[locale]).split('\n')
        const marker = ordered ? `${index + 1}.` : '-'
        return [`${marker} ${first}`, ...rest.map((line) => `  ${line}`)]
          .join('\n')
          .trimEnd()
      })
      .join('\n')
  const title = `${t('library:printEyebrow')} · ${slip.artifact.filename}`
  const message = [
    title,
    t('library:printSummary'),
    [
      t('library:templateChecks'),
      `- ${t('library:templateCheckManifold')}`,
      `- ${t('library:templateCheckBed', sizeOf(slip.check.size))}`,
      t('library:printChecksLimit'),
    ].join('\n'),
    [
      t('library:printSettings'),
      t('library:printSettingsHelp'),
      ...printSlipSheet.settings.map(
        ({ id, quotes }) =>
          `${t(`library:printSetting_${id}`)}\n${list(quotes)}`,
      ),
    ].join('\n\n'),
    `${t('library:printAdult')}\n${list(printSlipSheet.adult)}`,
    [
      t(adult ? 'library:printChecklist_adult' : 'library:printChecklist'),
      ...printSlipSheet.checklist.map(
        ({ id, quotes }) =>
          `${t(`library:printMoment_${id}`)}\n${list(quotes)}`,
      ),
    ].join('\n\n'),
    `${t('library:printUsb')}\n${list(printSlipSheet.usb, true)}`,
    t('mobile:printShareLink', { url }),
  ].join('\n\n')
  return { title, message }
}
