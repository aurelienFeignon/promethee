import { z } from 'zod'
import { parentCodeAttemptSchema } from './accounts.js'
import { artifactSchema } from './artifacts.js'
import { slugSchema } from './curriculum.js'
import { serverMeshCheckSchema } from './stl-mesh.js'

/**
 * The print slip of a file of the library (ADR 0006, T8): the settings
 * the slicing lesson teaches, its safety and stop conditions, the USB
 * stick procedure and the adult's role, all quoted word for word from
 * the reviewed lessons. Prométhée sends nothing to the printer: the adult
 * inserts the stick and starts the print on the printer's screen.
 */

/** A lesson of the workshop, by its slugs. */
export interface PrintLessonRef {
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

const ref = (
  courseSlug: string,
  moduleSlug: string,
  lessonSlug: string,
): PrintLessonRef => ({ courseSlug, moduleSlug, lessonSlug })

/**
 * The lessons a child does first (D6), each met by one of its lessons:
 * the rules of the workshop, starting a print, and « Choisir le profil et
 * trancher le cube ». In this order; a completion is the child's word.
 */
export const printSlipLessons = [
  {
    id: 'rules',
    lessons: [
      ref('my-first-print', 'meet-the-machine', 'hello-printer'),
      ref('3d-printer-start', 'prepare-workshop', 'workshop-rules'),
    ],
  },
  {
    id: 'start',
    lessons: [
      ref('my-first-print', 'meet-the-machine', 'start-and-watch'),
      ref('3d-printer-start', 'first-print', 'print-preloaded-model'),
    ],
  },
  {
    id: 'slicing',
    lessons: [
      ref('3d-printer-start', 'my-own-print', 'slice-calibration-cube'),
    ],
  },
] as const satisfies readonly {
  id: string
  lessons: readonly PrintLessonRef[]
}[]
export type PrintLessonNeed = (typeof printSlipLessons)[number]['id']

/** The page of a lesson, on the site. */
export const printLessonPath = ({
  courseSlug,
  moduleSlug,
  lessonSlug,
}: PrintLessonRef) =>
  `/paths/${courseSlug}/modules/${moduleSlug}/lessons/${lessonSlug}`

/** Every lesson a link of `LESSON_REQUIRED` may lead to. */
export const printLessonPaths = printSlipLessons.flatMap(({ lessons }) =>
  lessons.map(printLessonPath),
)

/** The page of the slip of a file, on the site. */
export const printSlipPath = (artifactId: string) =>
  `/library/${artifactId}/print`

/** The four settings the lesson teaches, in its order. */
export const printSettingIds = [
  'profiles',
  'layerHeight',
  'infill',
  'supportsAndBrim',
] as const

/** The four moments of the checklist, in their order. */
export const printChecklistMoments = [
  'before',
  'during',
  'stop',
  'after',
] as const

const text = z.string().trim().min(1).max(2000)

/**
 * Where a quote comes from: a step of a lesson (its index in the lesson),
 * or an entry of a reviewed 3D template. A test checks that the quote is
 * in it word for word, in French and in English.
 */
const quoteSourceSchema = z.union([
  z
    .object({
      course: slugSchema,
      lesson: slugSchema,
      step: z.number().int().min(0).max(40),
    })
    .strict(),
  z
    .object({
      template: slugSchema,
      field: z.enum(['slicerChecks', 'safety']),
      index: z.number().int().min(0).max(40),
    })
    .strict(),
])

export const printQuoteSchema = z
  .object({ source: quoteSourceSchema, fr: text, en: text })
  .strict()
export type PrintQuote = z.infer<typeof printQuoteSchema>

const quotes = z.array(printQuoteSchema).min(1).max(20)

/** The sheet of the slip, `content/print-slip/print-slip.json`. */
export const printSlipSheetSchema = z
  .object({
    formatVersion: z.literal(1),
    settings: z
      .array(z.object({ id: z.enum(printSettingIds), quotes }).strict())
      .length(printSettingIds.length)
      .refine(
        (settings) =>
          settings.every(({ id }, index) => id === printSettingIds[index]),
        { message: 'The four settings, in the order of the lesson' },
      ),
    adult: quotes,
    checklist: z
      .array(z.object({ id: z.enum(printChecklistMoments), quotes }).strict())
      .length(printChecklistMoments.length)
      .refine(
        (moments) =>
          moments.every(({ id }, index) => id === printChecklistMoments[index]),
        { message: 'The four moments, in their order' },
      ),
    usb: quotes,
  })
  .strict()
export type PrintSlipSheet = z.infer<typeof printSlipSheetSchema>

/**
 * The slip of a file as the API gives it: the file and the two blocking
 * checks of T7, on it (manifold, inside the build plate). The checks say
 * nothing of the success of a print.
 */
export const printSlipSchema = z.object({
  artifact: artifactSchema,
  check: serverMeshCheckSchema,
})
export type PrintSlip = z.infer<typeof printSlipSchema>

/**
 * The adult says it started the print on the printer's screen: on a
 * child's account, with its parent code; on its own, for one of its
 * children, with a tick.
 */
export const printLaunchInputSchema = z
  .object({
    launched: z.literal(true),
    childId: z.uuid().optional(),
    parentCode: parentCodeAttemptSchema.optional(),
  })
  .strict()
export type PrintLaunchInput = z.input<typeof printLaunchInputSchema>

/** An entry of the journal « who started », alike for the child and its parents. */
export const printLaunchSchema = z.object({
  id: z.uuid(),
  /** The name of the file when the print was started. */
  filename: z.string(),
  /** Display name of the adult; null once its account is deleted. */
  adult: z.string().nullable(),
  at: z.iso.datetime(),
})
export const printLaunchesSchema = z.object({
  entries: z.array(printLaunchSchema),
  hasMore: z.boolean(),
})
export type PrintLaunch = z.infer<typeof printLaunchSchema>
export type PrintLaunches = z.infer<typeof printLaunchesSchema>
