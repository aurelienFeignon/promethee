import { printSlipSheetSchema } from './print-slip.js'
import sheet from '../../../content/print-slip/print-slip.json'

/**
 * The reviewed sheet of the print slip (ADR 0006, T8): quotes of the
 * lessons and of the templates, word for word. Kept out of the index so
 * that a client without the slip never bundles it.
 */
export const printSlipSheet = printSlipSheetSchema.parse(sheet)
