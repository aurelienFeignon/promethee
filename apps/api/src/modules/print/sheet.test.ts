import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  courseSourceSchema,
  printLaunchInputSchema,
  printSettingIds,
  printSlipLesson,
  printSlipLessonPath,
  printSlipPath,
  printSlipSheetSchema,
  templateSourceSchema,
} from '@promethee/contracts'
import type { PrintQuote } from '@promethee/contracts'
import { printSlipSheet } from '@promethee/contracts/print-slip-sheet'

const content = (path: string): unknown =>
  JSON.parse(
    readFileSync(
      new URL(`../../../../../content/${path}`, import.meta.url),
      'utf8',
    ),
  )

const courses = new Map<string, ReturnType<typeof courseSourceSchema.parse>>()
const courseOf = (slug: string) => {
  if (!courses.has(slug))
    courses.set(slug, courseSourceSchema.parse(content(`${slug}/course.json`)))
  return courses.get(slug)!
}

/** The texts a quote says it comes from, in French and in English. */
function sourceOf({ source }: PrintQuote) {
  if ('template' in source) {
    const template = templateSourceSchema.parse(
      content(`stl-templates/${source.template}.json`),
    )
    return template[source.field][source.index]!
  }
  const lesson = courseOf(source.course)
    .modules.flatMap(({ lessons }) => lessons)
    .find(({ slug }) => slug === source.lesson)!
  const step = (locale: 'fr' | 'en') =>
    lesson.translations[locale]!.steps[source.step]!.instruction
  return { fr: step('fr'), en: step('en') }
}

const quotes = [
  ...printSlipSheet.settings.flatMap(({ quotes }) => quotes),
  ...printSlipSheet.usb,
  ...printSlipSheet.adult,
  ...printSlipSheet.checklist,
]

describe('the sheet of the print slip (T8)', () => {
  it('quotes the lessons and the templates word for word, in both languages', () => {
    expect(quotes.length).toBeGreaterThan(20)
    for (const quote of quotes) {
      const source = sourceOf(quote)
      expect(source.fr).toContain(quote.fr)
      expect(source.en).toContain(quote.en)
    }
  })

  it('gives the four settings of the lesson, in its order', () => {
    expect(printSlipSheet.settings.map(({ id }) => id)).toEqual([
      ...printSettingIds,
    ])
    const reordered = {
      ...printSlipSheet,
      settings: [...printSlipSheet.settings].reverse(),
    }
    expect(printSlipSheetSchema.safeParse(reordered).success).toBe(false)
  })

  it('checks the USB label as the template does, and lets only the adult start', () => {
    const texts = quotes.map(({ fr }) => fr)
    expect(texts).toContain(
      'Sur clé USB : `Exporter le fichier G-code` (`Export G-code file`), vérifie le libellé sur ton écran.',
    )
    expect(texts).toContain(
      'C’est l’adulte qui lance l’impression, sur l’écran de la machine. Toi, tu regardes.',
    )
    expect(texts.some((text) => text.includes('FAT32'))).toBe(true)
    // The child never presses the start, and nothing is promised.
    for (const { fr, en } of quotes) {
      expect(fr).not.toMatch(/appuyer sur le bouton de lancement/)
      expect(fr).not.toMatch(/\bsûre?s?\b|sans danger|garanti/i)
      expect(en).not.toMatch(/\bsafe\b|guarantee/i)
      expect(fr).not.toMatch(/code d’accès/)
    }
  })

  it('points to the slicing lesson and to the page of a slip', () => {
    expect(printSlipLesson).toEqual({
      courseSlug: '3d-printer-start',
      moduleSlug: 'my-own-print',
      lessonSlug: 'slice-calibration-cube',
    })
    expect(printSlipLessonPath).toBe(
      '/paths/3d-printer-start/modules/my-own-print/lessons/slice-calibration-cube',
    )
    expect(printSlipPath('abc')).toBe('/library/abc/print')
  })

  it('takes only a start said by the adult', () => {
    expect(printLaunchInputSchema.safeParse({}).success).toBe(false)
    expect(printLaunchInputSchema.safeParse({ launched: false }).success).toBe(
      false,
    )
    expect(
      printLaunchInputSchema.safeParse({ launched: true, gcode: 'x' }).success,
    ).toBe(false)
    expect(
      printLaunchInputSchema.safeParse({ launched: true, parentCode: '735102' })
        .success,
    ).toBe(true)
  })
})
