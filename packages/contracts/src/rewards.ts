import { z } from 'zod'

export const rewardIds = [
  'first-lesson',
  'five-lessons',
  'ten-lessons',
  'freecad-discovery',
  'freecad-solids',
  'freecad-precision',
  'freecad-parametric',
  'freecad-capstone',
  'freecad-course',
  'printing-course',
  'electronics-course',
] as const

export type RewardId = (typeof rewardIds)[number]

export const rewardsSchema = z.object({
  lessons: z.number().int().nonnegative(),
  points: z.number().int().nonnegative(),
  badges: z.array(
    z.object({
      id: z.enum(rewardIds),
      current: z.number().int().nonnegative(),
      goal: z.number().int().positive(),
      earnedAt: z.iso.datetime().nullable(),
    }),
  ),
})
