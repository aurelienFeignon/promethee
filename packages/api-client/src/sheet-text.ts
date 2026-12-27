/**
 * The reviewed texts of a sheet (templates of T7, print slip of T8), read
 * as the site and the Android app show them: paragraphs split by a blank
 * line, a block whose lines all start with `- ` as a list, and `code`
 * spans between backticks. No React: each client renders the parts.
 */

/** A reviewed text, in French and in English, as a sheet quotes it. */
export interface Quote {
  fr: string
  en: string
}

/** The size of a part, as the texts name its three axes. */
export const sizeOf = ([x, y, z]: readonly [number, number, number]) => ({
  x,
  y,
  z,
})

/** A piece of a reviewed text, written as code between backticks. */
export interface SheetSpan {
  text: string
  code: boolean
}

/** A block of a reviewed text: a paragraph, or the items of a list. */
export type SheetBlock =
  { kind: 'paragraph'; text: string } | { kind: 'list'; items: string[] }

/** The spans of a text, every other one between backticks. */
export const sheetSpans = (text: string): SheetSpan[] =>
  text.split('`').map((part, index) => ({ text: part, code: index % 2 === 1 }))

/** The blocks of a text, its paragraphs and its lists `- ` kept. */
export function sheetBlocks(text: string): SheetBlock[] {
  return text.split('\n\n').map((block) => {
    const lines = block.split('\n')
    return lines.every((line) => line.startsWith('- '))
      ? { kind: 'list', items: lines.map((line) => line.slice(2)) }
      : { kind: 'paragraph', text: block }
  })
}

/**
 * A text as plain words, for a share or a copy: backticks dropped, a
 * list item opened by « - ». Words and their order are those reviewed.
 */
export const sheetPlainText = (text: string) =>
  sheetBlocks(text)
    .map((block) =>
      block.kind === 'list'
        ? block.items.map((item) => `- ${item.replaceAll('`', '')}`).join('\n')
        : block.text.replaceAll('`', ''),
    )
    .join('\n\n')
