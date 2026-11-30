import { z } from 'zod'
import { contentLocaleSchema, slugSchema, titleSchema } from './curriculum.js'

export const skillsSchema = z.array(
  z.object({
    skill: z.literal('freecad-first-sketch'),
    level: z.enum(['NOT_STARTED', 'DISCOVERY', 'GUIDED_PRACTICE']),
    badge: z.literal('first-sketch'),
    earnedAt: z.iso.datetime().nullable(),
    exercisePassedAt: z.iso.datetime().nullable(),
    exerciseAvailable: z.boolean(),
    evidence: z.object({
      courseSlug: slugSchema,
      moduleSlug: slugSchema,
      lessonSlug: slugSchema,
      title: titleSchema,
      locale: contentLocaleSchema,
    }),
  }),
)
