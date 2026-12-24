import { z } from 'zod'
import {
  bookmarkInputSchema,
  lessonSummarySchema,
  localizedTitleSchema,
  slugSchema,
} from './curriculum.js'

/**
 * NOT_STARTED: nothing recorded yet. IN_PROGRESS: a lesson was started or
 * completed. COMPLETED: every published lesson is completed.
 */
export const progressStatusSchema = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
])

const progressCounts = {
  slug: slugSchema,
  completedLessons: z.number().int().nonnegative(),
  totalLessons: z.number().int().nonnegative(),
  status: progressStatusSchema,
}

/** Progress of the signed-in learner in each published course. */
export const learningProgressSchema = z.object({
  courses: z.array(
    z.object({
      ...progressCounts,
      modules: z.array(z.object(progressCounts)),
    }),
  ),
})

const localizedEntry = localizedTitleSchema.extend({ slug: slugSchema })

/**
 * Lesson to resume, chosen from the latest activity of the account.
 * `stepCount` counts the French steps the bookmark is checked against and
 * `step` never exceeds it.
 */
export const learningResumeSchema = z.object({
  resume: z
    .object({
      course: localizedEntry,
      module: localizedEntry,
      lesson: lessonSummarySchema.extend({
        stepCount: z.number().int().min(1).max(30),
      }),
      /** Bookmarked step, null when the lesson has none. */
      step: bookmarkInputSchema.shape.step.nullable(),
    })
    .nullable(),
})

export type ProgressStatus = z.infer<typeof progressStatusSchema>
export type LearningProgress = z.infer<typeof learningProgressSchema>
export type CourseProgress = LearningProgress['courses'][number]
