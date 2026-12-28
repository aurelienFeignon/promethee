import { z } from 'zod'

export const slugSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
export const contentLocaleSchema = z.enum(['fr', 'en'])
export const titleSchema = z.string().trim().min(1).max(160)
export const summarySchema = z.string().trim().min(1).max(1000)
/** Text of a step, as the database keeps it. */
export const stepTextSchema = z
  .object({
    title: titleSchema,
    instruction: z.string().trim().min(1).max(4000),
  })
  .strict()
export const stepTextsSchema = z.array(stepTextSchema).min(1).max(30)

/**
 * Size limit of a figure, in bytes of its SVG file: a schema, not a photo.
 * The SVG travels in the lesson and in the offline cache of the app.
 */
export const figureMaxBytes = 64 * 1024
/**
 * File of a figure, relative to the folder of its course: `figures/`, then
 * a slug and `.svg`. No other folder, no `..`, no leading `/`.
 */
export const figureFileSchema = z
  .string()
  .max(96)
  .regex(/^figures\/[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/)
/** Text alternative of a figure, in the language of its step. */
export const figureAltSchema = z.string().trim().min(10).max(300)
export const stepFigureSourceSchema = z
  .object({ file: figureFileSchema, alt: figureAltSchema })
  .strict()
/** A step of a course file: its text and, optionally, its figure. */
export const lessonStepSourceSchema = stepTextSchema
  .extend({ figure: stepFigureSourceSchema.optional() })
  .strict()
/** A figure as the API serves it: the checked SVG and its alternative. */
export const stepFigureSchema = z.object({
  svg: z.string().min(1).max(figureMaxBytes),
  alt: figureAltSchema,
})
/**
 * A step as the API serves it. `figure` is absent from a step without one,
 * and null is tolerated. The object is not strict, unlike the steps before
 * the figures: a field added later is dropped by the installed APKs
 * instead of failing the whole lesson.
 */
export const lessonStepSchema = z.object({
  title: titleSchema,
  instruction: stepTextSchema.shape.instruction,
  figure: stepFigureSchema.nullish(),
})
export const stepsSchema = z.array(lessonStepSchema).min(1).max(30)

/**
 * The English figure of a step shows the French one: the same file, or
 * its variant `-en.svg` when the drawing holds words.
 */
export function englishFigureFile(file: string) {
  return file.replace(/\.svg$/, '-en.svg')
}

/**
 * Ages of a course audience. It reaches 18 so that a course may target the
 * end of the secondary school; a child account stops at 17
 * (`childAgeRange`), since an adult has a parent account.
 */
export const learnerAgeRange = { min: 3, max: 18 } as const
const audienceAgeSchema = z
  .number()
  .int()
  .min(learnerAgeRange.min)
  .max(learnerAgeRange.max)
/** Audience of a published course; a null maxAge means "and older". */
export const audienceSchema = z.object({
  minAge: audienceAgeSchema,
  maxAge: audienceAgeSchema.nullable(),
})
export const audienceSourceSchema = z
  .object({ minAge: audienceAgeSchema, maxAge: audienceAgeSchema.optional() })
  .strict()
  .refine(({ minAge, maxAge }) => maxAge === undefined || maxAge >= minAge, {
    message: 'maxAge must be greater than or equal to minAge',
    path: ['maxAge'],
  })

export const localizedTitleSchema = z.object({
  title: titleSchema,
  locale: contentLocaleSchema,
})
export const courseSummarySchema = localizedTitleSchema.extend({
  slug: slugSchema,
  summary: summarySchema,
  audience: audienceSchema.nullable(),
})
export const catalogSchema = z.array(courseSummarySchema)
export const lessonSummarySchema = localizedTitleSchema.extend({
  slug: slugSchema,
  minutes: z.number().int().positive().max(240),
})
export const courseSchema = courseSummarySchema.extend({
  modules: z.array(
    localizedTitleSchema.extend({
      slug: slugSchema,
      lessons: z.array(lessonSummarySchema),
    }),
  ),
})
export const lessonSchema = lessonSummarySchema.extend({
  courseSlug: slugSchema,
  moduleSlug: slugSchema,
  summary: summarySchema,
  steps: stepsSchema,
})

const courseText = z
  .object({ title: titleSchema, summary: summarySchema })
  .strict()
const moduleText = z.object({ title: titleSchema }).strict()
const lessonText = courseText.extend({
  steps: z.array(lessonStepSourceSchema).min(1).max(30),
})
const lessonSource = z
  .object({
    slug: slugSchema,
    minutes: lessonSummarySchema.shape.minutes,
    translations: z
      .object({ fr: lessonText, en: lessonText.optional() })
      .strict(),
  })
  .strict()
  .refine(
    ({ translations: { fr, en } }) =>
      !en || en.steps.length === fr.steps.length,
    {
      message: 'Translated lessons must have the same number of steps',
      path: ['translations', 'en', 'steps'],
    },
  )
  .superRefine(({ translations: { fr, en } }, context) => {
    en?.steps.forEach((step, index) => {
      const french = fr.steps[index]?.figure?.file
      const english = step.figure?.file
      if (
        french === english ||
        (french && english === englishFigureFile(french))
      )
        return
      context.addIssue({
        code: 'custom',
        message:
          'The English step must show the figure of the French step: the same file or its "-en.svg" variant',
        path: ['translations', 'en', 'steps', index, 'figure'],
      })
    })
  })

function uniqueSlugs<T extends { slug: string }>(schema: z.ZodType<T>) {
  return z
    .array(schema)
    .min(1)
    .max(50)
    .refine(
      (values) =>
        new Set(values.map(({ slug }) => slug)).size === values.length,
      'Slugs must be unique within their parent',
    )
}
const moduleSource = z
  .object({
    slug: slugSchema,
    translations: z
      .object({ fr: moduleText, en: moduleText.optional() })
      .strict(),
    lessons: uniqueSlugs(lessonSource),
  })
  .strict()
export const courseSourceSchema = z
  .object({
    slug: slugSchema,
    translations: z
      .object({ fr: courseText, en: courseText.optional() })
      .strict(),
    audience: audienceSourceSchema.optional(),
    modules: uniqueSlugs(moduleSource),
  })
  .strict()

export type ContentLocale = z.infer<typeof contentLocaleSchema>
export type CourseSource = z.infer<typeof courseSourceSchema>
export type CourseSummary = z.infer<typeof courseSummarySchema>
export type Course = z.infer<typeof courseSchema>
export type Lesson = z.infer<typeof lessonSchema>
export type Audience = z.infer<typeof audienceSchema>

/** The figure files a course names, each once, in reading order. */
export function courseFigureFiles(source: CourseSource) {
  const files = new Set<string>()
  for (const courseModule of source.modules)
    for (const lesson of courseModule.lessons)
      for (const text of [lesson.translations.fr, lesson.translations.en])
        for (const step of text?.steps ?? [])
          if (step.figure) files.add(step.figure.file)
  return [...files]
}

/** Whether an age falls within a course audience; false when either is unknown. */
export function audienceIncludes(
  audience: Audience | null,
  age: number | null,
) {
  return (
    audience !== null &&
    age !== null &&
    age >= audience.minAge &&
    (audience.maxAge === null || age <= audience.maxAge)
  )
}

export const completionSchema = z.object({
  completedAt: z.iso.datetime().nullable(),
})

export const bookmarkInputSchema = z
  .object({ step: z.number().int().min(1).max(30) })
  .strict()
/**
 * `step` is where the learner stands and may move back. `furthestStep` is
 * the highest step ever reached and never decreases: the steps before it
 * count as done.
 */
export const bookmarkSchema = bookmarkInputSchema.extend({
  step: bookmarkInputSchema.shape.step.nullable(),
  furthestStep: bookmarkInputSchema.shape.step.nullable(),
})

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
})
export const historySchema = z.object({
  entries: z.array(
    localizedTitleSchema.extend({
      courseSlug: slugSchema,
      moduleSlug: slugSchema,
      lessonSlug: slugSchema,
      completedAt: z.iso.datetime(),
      realization: z.string().min(1).nullable(),
    }),
  ),
  hasMore: z.boolean(),
})

export * from './exercise.js'
