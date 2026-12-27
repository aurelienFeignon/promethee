/**
 * The assistant's restricted Markdown (ADR 0006), read in linear time:
 * blocks (paragraphs, headings shown as bold lines, lists, code blocks),
 * then the inline elements of their text (emphasis, code, links). No
 * pattern may backtrack over the text: the model writes it, a 16 KB
 * answer full of openers must not freeze the page. The site and the
 * Android app render the same blocks.
 */

export type MarkdownBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }

const fence = /^\s*(```|~~~)/
const listItem = /^\s*([-*+]|\d{1,3}[.)])\s+(.*)$/
// Anchored and followed by nothing open-ended: no backtracking.
const headingMark = /^[ \t]{0,3}#{1,6}[ \t]+/

/** The text of a heading, without its closing hashes. */
function headingText(rest: string) {
  const text = rest.trim()
  let end = text.length
  while (end > 0 && text[end - 1] === '#') end--
  return end === 0 || text[end - 1] === ' ' || text[end - 1] === '\t'
    ? text.slice(0, end).trimEnd()
    : text
}

export function parseBlocks(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []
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
    const title = headingMark.exec(line)
    if (title) {
      flush()
      blocks.push({
        kind: 'heading',
        text: headingText(line.slice(title[0].length)),
      })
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

/** An inline element: text, code, emphasis, or a link (null: not allowed). */
export type MarkdownInline =
  | string
  | { kind: 'code'; text: string }
  | { kind: 'strong' | 'em'; children: MarkdownInline[] }
  | { kind: 'link'; href: string; children: MarkdownInline[] }

/** Nesting of emphasis and links read; deeper, the text stays plain. */
const maxDepth = 4
/** Longest link target read; a longer one stays text. */
const maxTarget = 2048

const isWordCharacter = (character: string | undefined) =>
  character !== undefined && /[\p{L}\p{N}]/u.test(character)

/**
 * The next index of `needle` from a position that only grows: each search
 * starts where the previous one ended, so a text full of openers without
 * their closer is read once, not once per opener.
 */
function nextOf(text: string, needle: string) {
  let found = -2
  return (from: number) => {
    if (found === -2 || (found !== -1 && found < from))
      found = text.indexOf(needle, from)
    return found
  }
}

/** The runs of backticks of `text`, each with the next run of its length. */
function backtickRuns(text: string) {
  const runs: { start: number; length: number }[] = []
  for (let index = 0; index < text.length;) {
    if (text[index] !== '`') {
      index++
      continue
    }
    const start = index
    while (text[index] === '`') index++
    runs.push({ start, length: index - start })
  }
  const closing = new Map<number, number>()
  const lastOfLength = new Map<number, number>()
  for (let index = runs.length - 1; index >= 0; index--) {
    const run = runs[index]!
    const next = lastOfLength.get(run.length)
    if (next !== undefined) closing.set(run.start, next)
    lastOfLength.set(run.length, run.start)
  }
  return {
    lengthAt: new Map(runs.map((run) => [run.start, run.length])),
    closing,
  }
}

/**
 * The target of a link from `start`, just after `](`, up to its `)`: one
 * level of parentheses, an optional title in double quotes. Null when
 * there is none or it runs too long.
 */
function readTarget(text: string, start: number) {
  let index = start
  while (text[index] === ' ') index++
  const from = index
  let depth = 0
  for (; index < text.length && index - from <= maxTarget; index++) {
    const character = text[index]!
    if (character === '(') {
      if (++depth > 1) return null
    } else if (character === ')') {
      if (depth === 0) break
      depth--
    } else if (/\s/.test(character)) break
  }
  const href = text.slice(from, index)
  if (!href || depth) return null
  while (text[index] === ' ') index++
  if (text[index] === '"') {
    const close = text.indexOf('"', index + 1)
    if (close === -1 || close - index > maxTarget) return null
    index = close + 1
    while (text[index] === ' ') index++
  }
  return text[index] === ')' ? { href, end: index + 1 } : null
}

/**
 * The inline elements of a text: code first, then images (their
 * description only), links, bold and italics. Whatever does not close
 * stays text.
 */
export function parseInline(
  text: string,
  allowLink: (href: string) => string | null,
  depth = 0,
): MarkdownInline[] {
  if (depth >= maxDepth) return [text]
  const nodes: MarkdownInline[] = []
  const { lengthAt, closing } = backtickRuns(text)
  const finders = {
    bracket: nextOf(text, ']'),
    '**': nextOf(text, '**'),
    __: nextOf(text, '__'),
    '*': nextOf(text, '*'),
    _: nextOf(text, '_'),
  }
  let plain = 0
  const take = (from: number, node: MarkdownInline, to: number) => {
    if (from > plain) nodes.push(text.slice(plain, from))
    nodes.push(node)
    plain = to
    return to
  }
  const inner = (from: number, to: number) =>
    parseInline(text.slice(from, to), allowLink, depth + 1)

  /** A `[label](target)` from `start`, or null; an image may have no label. */
  const readLink = (start: number, image = false) => {
    const close = finders.bracket(start + 1)
    if (close === -1 || (!image && close === start + 1)) return null
    if (text[close + 1] !== '(') return null
    const target = readTarget(text, close + 2)
    return target && { label: [start + 1, close] as const, ...target }
  }

  for (let index = 0; index < text.length;) {
    const character = text[index]
    if (character === '`') {
      const length = lengthAt.get(index)!
      const close = closing.get(index)
      if (close === undefined) index += length
      else
        index = take(
          index,
          { kind: 'code', text: text.slice(index + length, close).trim() },
          close + length,
        )
      continue
    }
    if (character === '!' && text[index + 1] === '[') {
      const link = readLink(index + 1, true)
      if (link) {
        // No image, not even a remote one: its description only.
        index = take(index, text.slice(...link.label), link.end)
        continue
      }
    }
    if (character === '[') {
      const link = readLink(index)
      if (link) {
        const children = inner(...link.label)
        const href = allowLink(link.href)
        if (href)
          index = take(index, { kind: 'link', href, children }, link.end)
        else {
          // An address off the list: its label, as text.
          if (index > plain) nodes.push(text.slice(plain, index))
          nodes.push(...children)
          index = plain = link.end
        }
        continue
      }
    }
    if (character === '*' || character === '_') {
      const double = text[index + 1] === character
      const width = double ? 2 : 1
      const opensWord =
        character === '*' || double || !isWordCharacter(text[index - 1])
      const first = text[index + width]
      if (opensWord && first !== undefined && /\S/.test(first)) {
        const key = (double ? character + character : character) as
          '**' | '__' | '*' | '_'
        const close = finders[key](index + width)
        const closesWord =
          character === '*' || double || !isWordCharacter(text[close + 1])
        if (close > index + width && closesWord) {
          index = take(
            index,
            {
              kind: double ? 'strong' : 'em',
              children: inner(index + width, close),
            },
            close + width,
          )
          continue
        }
      }
      index += width
      continue
    }
    index++
  }
  if (plain < text.length) nodes.push(text.slice(plain))
  return nodes
}
