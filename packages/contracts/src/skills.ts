import { z } from 'zod'
import { contentLocaleSchema, slugSchema, titleSchema } from './curriculum.js'

export const skillsSchema = z.array(
  z.object({
    skill: z.literal('freecad-first-sketch'),
    level: z.enum([
      'NOT_STARTED',
      'DISCOVERY',
      'GUIDED_PRACTICE',
      'AUTONOMY',
      'MASTERY',
    ]),
    badge: z.literal('first-sketch'),
    earnedAt: z.iso.datetime().nullable(),
    exercisePassedAt: z.iso.datetime().nullable(),
    exerciseAvailable: z.boolean(),
    reviewedAt: z.iso.datetime().nullable(),
    masteredAt: z.iso.datetime().nullable(),
    evidence: z.object({
      courseSlug: slugSchema,
      moduleSlug: slugSchema,
      lessonSlug: slugSchema,
      title: titleSchema,
      locale: contentLocaleSchema,
    }),
  }),
)

export const practicalReviewInputSchema = z
  .object({
    observed: z.literal(true),
    stage: z.enum(['AUTONOMY', 'MASTERY']).default('AUTONOMY'),
  })
  .strict()
export const practicalReviewSchema = z.object({
  reviewedAt: z.iso.datetime(),
  masteredAt: z.iso.datetime().nullable(),
})
export const practicalCandidatesSchema = z.array(
  z.object({
    id: z.uuid(),
    displayName: z.string().min(1),
    reviewedAt: z.iso.datetime().nullable(),
    masteredAt: z.iso.datetime().nullable(),
  }),
)

export type PracticalStage = z.output<
  typeof practicalReviewInputSchema
>['stage']
