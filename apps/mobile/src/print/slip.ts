import type { TFunction } from 'i18next'
import { sheetPlainText } from '@promethee/api-client'
import type { PrintSlip } from '@promethee/api-client'
import { printSlipSheet } from '@promethee/api-client/print-slip-sheet'

type Quotes = readonly { fr: string; en: string }[]

/** A slip whose file passed both checks. */
export type CheckedSlip = PrintSlip & {
  check: Extract<PrintSlip['check'], { ok: true }>
}

/**
 * The slip as plain text, for the share of the phone: the same titles,
 * the same quotes in the same order as on the screen and on the site,
 * then the link of the page that prints it. Only for a file that passed
 * both checks: a refused one has no slip.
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
  const list = (quotes: Quotes, ordered = false) =>
    quotes
      .map((quote, index) => {
        const [first = '', ...rest] = sheetPlainText(quote[locale]).split('\n')
        const marker = ordered ? `${index + 1}.` : '-'
        return [`${marker} ${first}`, ...rest.map((line) => `  ${line}`)]
          .join('\n')
          .trimEnd()
      })
      .join('\n')
  const [x, y, z] = slip.check.size
  const sheet = printSlipSheet
  return [
    `${t('library:printEyebrow')} · ${slip.artifact.filename}`,
    t('library:printSummary'),
    [
      t('library:templateChecks'),
      `- ${t('library:templateCheckManifold')}`,
      `- ${t('library:templateCheckBed', { x, y, z })}`,
      t('library:printChecksLimit'),
    ].join('\n'),
    [
      t('library:printSettings'),
      t('library:printSettingsHelp'),
      ...sheet.settings.map(
        ({ id, quotes }) =>
          `${t(`library:printSetting_${id}`)}\n${list(quotes)}`,
      ),
    ].join('\n\n'),
    `${t('library:printAdult')}\n${list(sheet.adult)}`,
    [
      t(adult ? 'library:printChecklist_adult' : 'library:printChecklist'),
      ...sheet.checklist.map(
        ({ id, quotes }) =>
          `${t(`library:printMoment_${id}`)}\n${list(quotes)}`,
      ),
    ].join('\n\n'),
    `${t('library:printUsb')}\n${list(sheet.usb, true)}`,
    t('mobile:printShareLink', { url }),
  ].join('\n\n')
}
