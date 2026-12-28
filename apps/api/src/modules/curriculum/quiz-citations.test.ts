import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { courseSourceSchema, quizSourceSchema } from '@promethee/contracts'
import { describe, expect, it } from 'vitest'
import { readRepoJson } from '../../scripts/cli.js'

const content = fileURLToPath(
  new URL('../../../../../content/', import.meta.url),
)

const quizzes = (
  await Promise.all(
    (await readdir(content, { withFileTypes: true }))
      .filter(
        (entry) =>
          entry.isDirectory() &&
          existsSync(join(content, entry.name, 'quizzes')),
      )
      .map(async ({ name }) =>
        (await readdir(join(content, name, 'quizzes')))
          .filter((file) => file.endsWith('.json'))
          .map((file) => ({ folder: name, file })),
      ),
  )
).flat()

const marks = { fr: ['«', '»'], en: ['“', '”'] } as const

/**
 * Quotes at the top level of a text: French guillemets or English double
 * quotes, which may hold nested quotes. Null when a quote is not closed.
 */
function citations(text: string, language: 'fr' | 'en') {
  const [open, close] = marks[language]
  const chars = [...text]
  const found: string[] = []
  let depth = 0
  let start = 0
  for (const [index, char] of chars.entries()) {
    if (char === open && depth++ === 0) start = index + 1
    else if (char === close && depth > 0 && --depth === 0)
      found.push(chars.slice(start, index).join('').trim())
  }
  return depth === 0 ? found : null
}

/**
 * A quote matches its source whatever its quote marks (a nested quote
 * changes style), its spaces, its case and its final punctuation.
 */
function normalizeCitation(text: string) {
  return text
    .replace(/[«»“”‘’'"]/g, "'")
    .replace(/\s*'\s*/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.,;:!?…]+$/, '')
    .trim()
    .toLowerCase()
}

/**
 * Whether the normalized text holds the citation as whole words: « degré »
 * is not found in « degrés ». An empty citation is never found.
 */
function quotes(text: string, citation: string) {
  const words = normalizeCitation(citation)
  if (!words) return false
  const escaped = words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,
    'u',
  ).test(text)
}

/** Every string of a value, joined: titles, summaries and steps. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (value && typeof value === 'object')
    return Object.values(value).flatMap(strings)
  return []
}

describe('citations', () => {
  it('finds top-level quotes, nested ones included', () => {
    expect(
      citations('Elle dit : « voir « A » puis « B ». » Et « C ».', 'fr'),
    ).toEqual(['voir « A » puis « B ».', 'C'])
    expect(citations('It says: “see ‘A’” and “B”.', 'en')).toEqual([
      'see ‘A’',
      'B',
    ])
    expect(citations('« pas fermée', 'fr')).toBeNull()
  })

  it('finds whole words only, and never an empty quote', () => {
    expect(quotes('les degrés de liberté', '« degré »')).toBe(false)
    expect(quotes('un degré de liberté', 'Degré')).toBe(true)
    expect(quotes('un degré', '')).toBe(false)
    expect(quotes('a (b) c', '(b)')).toBe(true)
  })

  it('ignores the quote style, the spaces and the final stop', () => {
    expect(normalizeCitation('la leçon “Les règles”.')).toBe(
      normalizeCitation('la leçon « Les règles » ;'),
    )
    expect(normalizeCitation('Show ‘Fully constrained’')).toBe(
      normalizeCitation('show “Fully constrained”'),
    )
    expect(normalizeCitation('a\u202fb  c…')).toBe('a b c')
  })
})

describe('provided quizzes quote their course word for word', () => {
  it.each(quizzes)(
    'content/$folder/quizzes/$file',
    async ({ folder, file }) => {
      const course = await readRepoJson(
        `content/${folder}/course.json`,
        courseSourceSchema,
      )
      const quiz = await readRepoJson(
        `content/${folder}/quizzes/${file}`,
        quizSourceSchema,
      )
      const missing: string[] = []
      for (const language of ['fr', 'en'] as const) {
        const text = normalizeCitation(
          strings([
            course.translations[language],
            course.modules.map((module) => [
              module.translations[language],
              module.lessons.map(({ translations }) => translations[language]),
            ]),
          ]).join(' ‖ '),
        )
        quiz.questions.forEach((question, index) => {
          const { prompt, explanation, choices } = question[language]
          // The wrong choices may be made up; the right one must be taught.
          for (const field of [
            prompt,
            explanation,
            choices[question.correct],
          ]) {
            const found = citations(field, language)
            if (!found) missing.push(`${language} q${index + 1}: unclosed`)
            for (const citation of found ?? [])
              if (!quotes(text, citation))
                missing.push(`${language} q${index + 1}: ${citation}`)
          }
        })
      }
      // A lesson fix must reach the quizzes that quote it.
      expect(missing).toEqual([])
    },
  )
})
