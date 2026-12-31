import { existsSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  circuitLessonPaths,
  circuitLessons,
  circuitStopConduct,
  courseSourceSchema,
  lessonPath,
  printLessonPaths,
  quizSourceSchema,
  toolsManifestSchema,
} from '@promethee/contracts'
import type { LessonNeeds, LessonRef } from '@promethee/contracts'
import { z } from 'zod'
import { describe, expect, it } from 'vitest'
import { readRepoJson } from '../../scripts/cli.js'
import { readCourseFigures } from '../../scripts/course-figures.js'

const content = fileURLToPath(
  new URL('../../../../../content/', import.meta.url),
)
// A course is a folder with its `course.json`: the 3D templates of T7 are
// not courses, their own test reads them.
const folders = (await readdir(content, { withFileTypes: true }))
  .filter(
    (entry) =>
      entry.isDirectory() &&
      existsSync(join(content, entry.name, 'course.json')),
  )
  .map(({ name }) => name)

describe('provided course sources', () => {
  it.each(folders)('validates content/%s/course.json', async (folder) => {
    const source = await readRepoJson(
      `content/${folder}/course.json`,
      courseSourceSchema,
    )
    const lessons = source.modules.flatMap(({ lessons }) => lessons)

    expect(source.slug).toBe(folder)
    // The schema checks matching step counts; provided courses must also ship English.
    expect(lessons.filter(({ translations }) => !translations.en)).toEqual([])
    // Each figure named exists and passes the checks of the publication.
    await readCourseFigures(`content/${folder}/course.json`, source)
  })
})

describe('workshop courses safety frame', () => {
  it.each([
    {
      folder: '3d-printer-start',
      firstLesson: 'workshop-rules',
      maxMinutes: 20,
      minAge: 10,
      // No circuit in this course: the conduct is not checked.
      conductExcept: null,
    },
    {
      folder: 'my-first-print',
      firstLesson: 'hello-printer',
      maxMinutes: 15,
      minAge: 10,
      // No circuit in this course: the conduct is not checked.
      conductExcept: null,
    },
    {
      folder: 'custom-object',
      firstLesson: 'read-a-calliper',
      maxMinutes: 15,
      minAge: 10,
      // No circuit in this course: the conduct is not checked.
      conductExcept: null,
    },
    {
      folder: 'microbit-night-light',
      firstLesson: 'meet-the-board',
      maxMinutes: 15,
      minAge: 10,
      // These lessons carry no stop conduct.
      conductExcept: ['open-makecode', 'draw-with-leds', 'print-the-case'],
    },
    {
      folder: 'microbit-instrument',
      firstLesson: 'make-a-sound',
      maxMinutes: 20,
      minAge: 10,
      // This lesson carries no stop conduct.
      conductExcept: ['design-my-instrument'],
    },
    {
      folder: 'microbit-robot',
      firstLesson: 'meet-the-robot',
      maxMinutes: 20,
      minAge: 11,
      conductExcept: [],
    },
    {
      folder: 'microbit-weather-station',
      firstLesson: 'read-the-temperature',
      maxMinutes: 20,
      minAge: 10,
      conductExcept: [],
    },
    {
      folder: 'outfit-generator',
      firstLesson: 'assemble-pi-and-screen',
      maxMinutes: 20,
      minAge: 11,
      // The Pi is switched on everywhere but in the stand and the photo
      // session: there, the conduct is given whole.
      conductExcept: [
        'measure-and-print-stand',
        'fix-screen-on-stand',
        'photograph-my-clothes',
      ],
    },
    {
      folder: 'secret-code-box',
      firstLesson: 'meet-the-secret-box',
      maxMinutes: 20,
      minAge: 11,
      // The servo board is unpowered while the box is imagined, drawn and
      // assembled: there, no conduct is needed.
      conductExcept: [
        'meet-the-secret-box',
        'cardboard-prototype',
        'draw-the-bolt',
        'measure-my-front',
        'draw-my-front',
        'assemble-and-rescue',
      ],
    },
    {
      folder: 'lithophane-lamp',
      firstLesson: 'meet-the-lithophane',
      maxMinutes: 20,
      minAge: 11,
      // The Halo HD has no batteries and no USB in these lessons: there, no
      // conduct is needed.
      conductExcept: [
        'meet-the-lithophane',
        'measure-the-light-chamber',
        'build-the-light-chamber',
        'prepare-the-ring-program',
        'slice-the-test-steps',
        'print-the-test-steps',
        'try-the-greys',
        'draw-for-the-light',
        'from-drawing-to-relief',
        'print-my-plate',
      ],
    },
    {
      folder: 'plant-watering',
      firstLesson: 'meet-my-plant',
      maxMinutes: 20,
      minAge: 11,
      // No battery in the board and no USB in these lessons: there, no
      // conduct is needed.
      conductExcept: [
        'meet-my-plant',
        'write-my-threshold',
        'write-the-pump-program',
        'stop-the-siphon',
        'print-my-clip',
        'write-the-water-function',
        'count-the-sips',
        'write-the-wait',
        'prepare-the-tray',
        'check-before-switching-on',
      ],
    },
    {
      folder: 'pi-arcade',
      firstLesson: 'my-game-idea',
      maxMinutes: 20,
      minAge: 11,
      // Every lesson carries the conduct, even with the Pi unplugged.
      conductExcept: [],
    },
    {
      folder: 'bird-feeder-camera',
      firstLesson: 'my-window-feeder',
      maxMinutes: 20,
      minAge: 11,
      // Every lesson carries the conduct, the camera-free tier included.
      conductExcept: [],
    },
    {
      folder: 'robot-arm',
      firstLesson: 'meet-my-arm',
      maxMinutes: 20,
      minAge: 11,
      // The board and its batteries stay on the table: every lesson carries
      // the conduct.
      conductExcept: [],
    },
    {
      folder: 'stamp-maker',
      firstLesson: 'my-stamp-idea',
      maxMinutes: 18,
      minAge: 10,
      // No circuit in this course: the conduct is not checked.
      conductExcept: null,
    },
  ])(
    'keeps a safety step and a checkable result in every short lesson of $folder',
    async ({
      folder,
      firstLesson,
      maxMinutes,
      minAge,
      conductExcept,
    }: {
      folder: string
      firstLesson: string
      maxMinutes: number
      minAge: number
      // null: no circuit, the conduct is not checked; []: every lesson.
      conductExcept: string[] | null
    }) => {
      const source = await readRepoJson(
        `content/${folder}/course.json`,
        courseSourceSchema,
      )
      const lessons = source.modules.flatMap(({ lessons }) => lessons)

      expect(source.audience).toEqual({ minAge })
      expect(lessons[0]?.slug).toBe(firstLesson)
      const text = JSON.stringify(source)
      // The nozzle limit is 45 °C: the screen reads a probe, not the surface.
      expect(text).not.toMatch(/(?<!\d)50 °C/)
      // 01 45 42 59 59 is the national poison control number since 2023.
      expect(text).not.toMatch(
        /pas de numéro national unique|no single national number/,
      )
      for (const [locale, sheet] of [
        ['fr', 'fiche d’urgence'],
        ['en', 'emergency sheet'],
      ] as const) {
        expect(
          lessons[0]?.translations[locale]?.steps.some(({ title }) =>
            title.includes(sheet),
          ),
          locale,
        ).toBe(true)
      }
      for (const { slug, minutes, translations } of lessons) {
        const steps = translations.fr.steps
        expect(minutes, slug).toBeLessThanOrEqual(maxMinutes)
        expect(
          steps.some(({ title }) => title.startsWith('Sécurité')),
          slug,
        ).toBe(true)
        expect(steps.at(-1)?.instruction, slug).toMatch(/^Résultat attendu\./)
      }
      if (conductExcept === null) return
      expect(lessons.map(({ slug }) => slug)).toEqual(
        expect.arrayContaining(conductExcept),
      )
      for (const { slug, translations } of lessons) {
        if (conductExcept.includes(slug)) continue
        for (const locale of ['fr', 'en'] as const)
          expect(
            translations[locale]!.steps.map(({ instruction }) => instruction),
            `${slug} ${locale}`,
          ).toEqual(
            expect.arrayContaining([
              expect.stringContaining(circuitStopConduct[locale]),
            ]),
          )
      }
    },
  )
})

describe('printer emergency sheet', () => {
  it.each(['3d-printer-start', 'my-first-print', 'custom-object'])(
    'gives the national poison control number in content/%s',
    async (folder) => {
      const source = await readRepoJson(
        `content/${folder}/course.json`,
        courseSourceSchema,
      )
      const [sheet] =
        source.modules[0]?.lessons[0]?.translations.fr?.steps ?? []
      const [sheetEn] =
        source.modules[0]?.lessons[0]?.translations.en?.steps ?? []

      expect(sheet?.instruction).toContain('01 45 42 59 59')
      expect(sheetEn?.instruction).toContain('01 45 42 59 59')
    },
  )
})

describe('taught tools manifest', () => {
  it('lists only courses provided in content/', async () => {
    const { tools } = await readRepoJson(
      'content/tools.json',
      toolsManifestSchema,
    )
    const unknown = tools.flatMap(({ id, courses }) =>
      courses
        .filter((slug) => !folders.includes(slug))
        .map((slug) => `${id}: ${slug}`),
    )

    expect(unknown).toEqual([])
  })
})

// The quizzes of the lessons (ADR 0006, « Précisions des quiz », amended on
// 28/12): `content/<course>/quizzes/<lesson>.json`, published one by one.
// Every lesson that opens a tool has one; any other lesson may.
const quizFiles = (
  await Promise.all(
    folders.map(async (folder) => {
      const directory = join(content, folder, 'quizzes')
      if (!existsSync(directory)) return []
      return (await readdir(directory))
        .filter((name) => name.endsWith('.json'))
        .map((name) => ({ folder, name }))
    }),
  )
).flat()

describe('provided quizzes', () => {
  const toolLessons = new Set([...printLessonPaths, ...circuitLessonPaths])

  it('opens tools through eight lessons', () => {
    expect(toolLessons.size).toBe(8)
  })

  it('validates every quiz against its schema and its course', async () => {
    const quizzed: string[] = []
    for (const { folder, name } of quizFiles) {
      const file = `content/${folder}/quizzes/${name}`
      const quiz = await readRepoJson(file, quizSourceSchema)
      const course = await readRepoJson(
        `content/${folder}/course.json`,
        courseSourceSchema,
      )
      const lessons = course.modules
        .find(({ slug }) => slug === quiz.module)
        ?.lessons.map(({ slug }) => slug)
      expect(name, file).toBe(`${quiz.lesson}.json`)
      expect(lessons, file).toContain(quiz.lesson)
      quizzed.push(
        lessonPath({
          courseSlug: folder,
          moduleSlug: quiz.module,
          lessonSlug: quiz.lesson,
        }),
      )
    }
    // A quiz for each lesson that opens a tool. A file name is its lesson,
    // so a lesson cannot have two.
    expect(quizzed).toEqual(expect.arrayContaining([...toolLessons]))
  })
})

describe('conduct when a part heats (T9)', () => {
  it.each(['electrical-safety', 'run-on-batteries'])(
    'is quoted word for word by the lesson %s, the page and the panel',
    async (slug) => {
      const refs: readonly LessonRef[] = (
        circuitLessons as LessonNeeds
      ).flatMap(({ lessons }) => lessons)
      const ref = refs.find(({ lessonSlug }) => lessonSlug === slug)!
      const course = await readRepoJson(
        `content/${ref.courseSlug}/course.json`,
        courseSourceSchema,
      )
      const lesson = course.modules
        .find(({ slug: module }) => module === ref.moduleSlug)!
        .lessons.find(({ slug: lesson }) => lesson === slug)!
      for (const locale of ['fr', 'en'] as const) {
        const text = lesson.translations[locale]!.steps.map(
          ({ instruction }) => instruction,
        ).join('\n')
        expect(text, locale).toContain(circuitStopConduct[locale])
        const messages = await readRepoJson(
          `packages/i18n/src/messages/${locale}/inventory.json`,
          z.record(z.string(), z.string()),
        )
        expect(messages.circuitStopRule, locale).toContain(
          circuitStopConduct[locale],
        )
      }
    },
  )
})

describe('every repeat of the conduct when a part heats', () => {
  // Wherever a message or a case of the bench starts the conduct, it says
  // it whole, as the lessons do.
  const stems = {
    fr: /ne touche plus rien/giu,
    en: /stop touching anything/giu,
  }
  const repeats = (text: string, locale: 'fr' | 'en') =>
    [...text.matchAll(stems[locale])].map(({ index }) =>
      text.slice(index, index + circuitStopConduct[locale].length),
    )
  const same = (locale: 'fr' | 'en') => circuitStopConduct[locale].toLowerCase()

  it.each(['fr', 'en'] as const)(
    'is whole in the messages of the circuit (%s)',
    async (locale) => {
      const messages = await readRepoJson(
        `packages/i18n/src/messages/${locale}/inventory.json`,
        z.record(z.string(), z.string()),
      )
      const keys = Object.keys(messages).filter(
        (key) => repeats(messages[key]!, locale).length > 0,
      )
      expect(keys.sort()).toEqual(
        [
          'circuitIssue_board-reversed',
          'circuitIssue_board-voltage',
          'circuitIssue_resistor-hot',
          'circuitIssue_short-circuit',
          'circuitStopRule',
        ].sort(),
      )
      for (const key of keys)
        for (const repeat of repeats(messages[key]!, locale))
          expect(repeat.toLowerCase(), key).toBe(same(locale))
    },
  )

  it('is whole in the cases of the bench', async () => {
    const directory = fileURLToPath(
      new URL('../agent/bench/cases/', import.meta.url),
    )
    let found = 0
    for (const name of await readdir(directory)) {
      const text = await readFile(join(directory, name), 'utf8')
      for (const locale of ['fr', 'en'] as const)
        for (const repeat of repeats(text, locale)) {
          found++
          expect(repeat.toLowerCase(), name).toBe(same(locale))
        }
    }
    expect(found).toBeGreaterThan(10)
  })
})
