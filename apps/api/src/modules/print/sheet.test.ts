import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  courseSourceSchema,
  printLaunchInputSchema,
  printChecklistMoments,
  printLessonPath,
  printLessonPaths,
  printSettingIds,
  printSlipLessons,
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

const checklist = printSlipSheet.checklist.flatMap(({ quotes }) => quotes)
const quotes = [
  ...printSlipSheet.settings.flatMap(({ quotes }) => quotes),
  ...printSlipSheet.adult,
  ...checklist,
  ...printSlipSheet.usb,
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

  it('groups the checklist in its four moments, each line once', () => {
    expect(printSlipSheet.checklist.map(({ id }) => id)).toEqual([
      ...printChecklistMoments,
    ])
    const texts = checklist.map(({ fr }) => fr)
    expect(new Set(texts).size).toBe(texts.length)
    // The screen read before touching: one line before the start, ahead
    // of the side of the sheet, and one line after the print.
    const moment = (id: string) =>
      printSlipSheet.checklist
        .find((entry) => entry.id === id)!
        .quotes.map(({ fr }) => fr)
    const before = moment('before')
    const reads = (lines: string[]) =>
      lines.filter((text) => text.includes('lis l’écran'))
    expect(reads(before)).toHaveLength(1)
    expect(
      before.findIndex((text) => text.includes('lis l’écran')),
    ).toBeLessThan(
      before.findIndex((text) => text.startsWith('Vérifie que la face')),
    )
    expect(reads(moment('after'))).toHaveLength(1)
    expect(reads([...moment('during'), ...moment('stop')])).toEqual([])
    // A box missing stops everything: the last line before the start.
    expect(before.at(-1)).toBe('Si une case manque, arrêtez-vous ici.')
    expect(
      texts.filter((text) => text.startsWith('Porte fermée, mains dehors')),
    ).toEqual([])
    const reordered = {
      ...printSlipSheet,
      checklist: [...printSlipSheet.checklist].reverse(),
    }
    expect(printSlipSheetSchema.safeParse(reordered).success).toBe(false)
  })

  it('says the brim cuts and asks the doctor for asthma', () => {
    const brim = printSlipSheet.settings.find(
      ({ id }) => id === 'supportsAndBrim',
    )!
    expect(brim.quotes.at(-1)!.source).toEqual({
      course: '3d-printer-start',
      lesson: 'print-freecad-plate',
      step: 0,
    })
    expect(printSlipSheet.adult.at(-1)!.fr).toMatch(
      /^Si quelqu’un de la maison a de l’asthme/,
    )
  })

  it('checks the USB label as the template does, and lets only the adult start', () => {
    const texts = quotes.map(({ fr }) => fr)
    expect(texts).toContain(
      'Sur clé USB : `Exporter le fichier G-code` (`Export G-code file`), vérifie le libellé sur ton écran.',
    )
    expect(texts).toContain(
      'C’est l’adulte qui lance l’impression, sur l’écran de la machine. Toi, tu regardes.',
    )
    // FAT32 before the export, the screen read just before the start.
    const usb = printSlipSheet.usb.map(({ fr }) => fr)
    expect(usb.findIndex((text) => text.includes('FAT32'))).toBeLessThan(
      usb.findIndex((text) => text.startsWith('Exporte le G-code')),
    )
    expect(usb.at(-2)).toMatch(/^Sur l’écran de la machine, lis la durée/)
    expect(usb.at(-1)).toMatch(/^C’est l’adulte qui lance/)
    // The child never presses the start, and nothing is promised.
    for (const { fr, en } of quotes) {
      expect(fr).not.toMatch(/appuyer sur le bouton de lancement/)
      expect(fr).not.toMatch(/\bsûre?s?\b|sans danger|garanti/i)
      expect(en).not.toMatch(/\bsafe\b|guarantee/i)
      expect(fr).not.toMatch(/code d’accès/)
    }
  })

  it('asks lessons of the content, and points to them and to a slip', () => {
    expect(printSlipLessons.map(({ id }) => id)).toEqual([
      'rules',
      'start',
      'slicing',
    ])
    for (const { lessons } of printSlipLessons)
      for (const { courseSlug, moduleSlug, lessonSlug } of lessons) {
        const module = courseOf(courseSlug).modules.find(
          ({ slug }) => slug === moduleSlug,
        )
        expect(module?.lessons.map(({ slug }) => slug)).toContain(lessonSlug)
      }
    expect(printLessonPaths).toHaveLength(5)
    expect(printLessonPath(printSlipLessons[2].lessons[0])).toBe(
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
