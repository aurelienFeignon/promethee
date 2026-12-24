import { z } from 'zod'
import { contentLocaleSchema, slugSchema, titleSchema } from './curriculum.js'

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
      /** Latest completion, bookmark move or exercise answer. */
      lastActivityAt: z.iso.datetime().nullable(),
      modules: z.array(z.object(progressCounts)),
    }),
  ),
})

const localizedEntry = z.object({
  slug: slugSchema,
  title: titleSchema,
  locale: contentLocaleSchema,
})

/**
 * Lesson to resume: BOOKMARK when it has a bookmark (the latest activity, or
 * the next lesson of the most recently active course), NEXT_LESSON for the
 * first unfinished lesson of that course without one. `stepCount` counts the
 * French steps the bookmark is checked against.
 */
export const learningResumeSchema = z.object({
  resume: z
    .object({
      reason: z.enum(['BOOKMARK', 'NEXT_LESSON']),
      course: localizedEntry,
      module: localizedEntry,
      lesson: localizedEntry.extend({
        minutes: z.number().int().positive().max(240),
        stepCount: z.number().int().min(1).max(30),
      }),
      /** Bookmarked step, null when the lesson has none. */
      step: z.number().int().min(1).max(30).nullable(),
    })
    .nullable(),
})

export type ProgressStatus = z.infer<typeof progressStatusSchema>
export type LearningProgress = z.infer<typeof learningProgressSchema>
export type CourseProgress = LearningProgress['courses'][number]
export type LearningResume = z.infer<typeof learningResumeSchema>['resume']
