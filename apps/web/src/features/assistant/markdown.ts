/**
 * Blocks of the assistant's restricted Markdown (ADR 0006): paragraphs,
 * headings shown as bold lines, lists and code blocks. Everything else is
 * text; the inline elements are read by `Markdown`.
 */

export type Block =
  | { kind: 'paragraph'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }

const fence = /^\s*(```|~~~)/
const listItem = /^\s*([-*+]|\d{1,3}[.)])\s+(.*)$/
const heading = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let paragraph: string[] = []
  const flush = () => {
    if (paragraph.length)
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ') })
    paragraph = []
  }
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!
    const opening = fence.exec(line)
    if (opening) {
      flush()
      const code: string[] = []
      // An unclosed block, as while it streams, runs to the end.
      while (
        ++index < lines.length &&
        !lines[index]!.trim().startsWith(opening[1]!)
      )
        code.push(lines[index]!)
      blocks.push({ kind: 'code', text: code.join('\n') })
      continue
    }
    if (!line.trim()) {
      flush()
      continue
    }
    const title = heading.exec(line)
    if (title) {
      flush()
      blocks.push({ kind: 'heading', text: title[1]! })
      continue
    }
    const item = listItem.exec(line)
    if (item) {
      flush()
      const ordered = /\d/.test(item[1]!)
      const previous = blocks.at(-1)
      if (previous?.kind === 'list' && previous.ordered === ordered)
        previous.items.push(item[2]!)
      else blocks.push({ kind: 'list', ordered, items: [item[2]!] })
      continue
    }
    const previous = blocks.at(-1)
    // An indented line goes on with the item above it.
    if (
      !paragraph.length &&
      previous?.kind === 'list' &&
      /^\s+/.test(line) &&
      lines[index - 1]?.trim()
    ) {
      const last = previous.items.length - 1
      previous.items[last] = `${previous.items[last]} ${line.trim()}`
      continue
    }
    paragraph.push(line.trim())
  }
  flush()
  return blocks
}
