import { z } from 'zod'

/** Answers of a multiple-choice exercise, in display order. */
export const choiceIds = ['a', 'b', 'c'] as const
const labels = z.string().trim().min(1).max(300)
/**
 * The text of a question of three choices, in one language: a lesson
 * exercise or a question of a quiz.
 */
export const choiceQuestionTextSchema = z
  .object({
    prompt: labels,
    choices: z.object({ a: labels, b: labels, c: labels }).strict(),
    explanation: z.string().trim().min(1).max(1200),
  })
  .strict()
const exerciseText = choiceQuestionTextSchema

export const exerciseSourceSchema = z
  .object({
    correct: z.enum(choiceIds),
    fr: exerciseText,
    en: exerciseText.optional(),
  })
  .strict()

export const exerciseAnswerSchema = z
  .object({ selected: z.enum(choiceIds) })
  .strict()
export const exerciseResultSchema = exerciseAnswerSchema.extend({
  correct: z.boolean(),
  explanation: exerciseText.shape.explanation,
})
export const exerciseSchema = exerciseText.omit({ explanation: true }).extend({
  locale: z.enum(['fr', 'en']),
  result: exerciseResultSchema.nullable(),
})
export type ExerciseChoice = (typeof choiceIds)[number]
export type ExerciseSource = z.infer<typeof exerciseSourceSchema>
