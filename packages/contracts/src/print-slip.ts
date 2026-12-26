import { z } from 'zod'
import { parentCodeAttemptSchema } from './accounts.js'
import { artifactSchema } from './artifacts.js'
import { slugSchema } from './curriculum.js'

/**
 * The print slip of a file of the library (ADR 0006, T8): the settings
 * the slicing lesson teaches, its safety and stop conditions, the USB
 * stick procedure and the adult's role, all quoted word for word from
 * the reviewed lessons. Prométhée sends nothing to the printer: the adult
 * inserts the stick and starts the print on the printer's screen.
 */

/**
 * The OrcaSlicer lesson a child does first (D6): « Choisir le profil et
 * trancher le cube ». Without its completion, no slip for a child.
 */
export const printSlipLesson = {
  courseSlug: '3d-printer-start',
  moduleSlug: 'my-own-print',
  lessonSlug: 'slice-calibration-cube',
} as const

/** The page of the slicing lesson, on the site. */
export const printSlipLessonPath = `/paths/${printSlipLesson.courseSlug}/modules/${printSlipLesson.moduleSlug}/lessons/${printSlipLesson.lessonSlug}`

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
    usb: quotes,
    adult: quotes,
    checklist: quotes,
  })
  .strict()
export type PrintSlipSheet = z.infer<typeof printSlipSheetSchema>

const sizeSchema = z.tuple([z.number(), z.number(), z.number()])

/**
 * The slip of a file as the API gives it: the file and the two blocking
 * checks of T7, run again on it (manifold, inside the build plate). The
 * checks say nothing of the success of a print.
 */
export const printSlipSchema = z.object({
  artifact: artifactSchema,
  check: z.union([
    z.object({
      ok: z.literal(true),
      triangles: z.number().int().positive(),
      size: sizeSchema,
    }),
    z.object({
      ok: z.literal(false),
      code: z.enum([
        'INVALID_STL',
        'TOO_MANY_TRIANGLES',
        'NOT_MANIFOLD',
        'OUT_OF_BED',
        'CHECK_FAILED',
      ]),
      size: sizeSchema.optional(),
    }),
  ]),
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
