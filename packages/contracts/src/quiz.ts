import { z } from 'zod'
import { choiceIds } from './exercise.js'
import { slugSchema } from './curriculum.js'

/**
 * The quiz of a lesson that opens a tool of the workshop (ADR 0006,
 * « Précisions des quiz »): three questions of three choices. The lesson
 * counts for the tool once completed and its quiz passed, all three right
 * in one attempt. Retries are unlimited; no score is shown.
 */
export const quizQuestionCount = 3

const label = z.string().trim().min(1).max(300)
const questionText = z
  .object({
    prompt: label,
    choices: z.object({ a: label, b: label, c: label }).strict(),
    explanation: z.string().trim().min(1).max(1200),
  })
  .strict()

export const quizQuestionSourceSchema = z
  .object({
    correct: z.enum(choiceIds),
    fr: questionText,
    en: questionText,
  })
  .strict()

/** A file `content/<course>/quizzes/<lesson>.json`, as it is published. */
export const quizSourceSchema = z
  .object({
    module: slugSchema,
    lesson: slugSchema,
    questions: z.array(quizQuestionSourceSchema).length(quizQuestionCount),
  })
  .strict()

/** One attempt: a choice for every question, in their order. */
export const quizAnswersSchema = z
  .object({
    answers: z.array(z.enum(choiceIds)).length(quizQuestionCount),
  })
  .strict()

/**
 * What an attempt gives back: right, or to review with the explanation of
 * the question. The right choice of a question is never sent.
 */
export const quizQuestionResultSchema = z.discriminatedUnion('correct', [
  z.object({ correct: z.literal(true) }),
  z.object({
    correct: z.literal(false),
    explanation: questionText.shape.explanation,
  }),
])
export const quizAttemptSchema = quizAnswersSchema.extend({
  /** All three right in this attempt. */
  passed: z.boolean(),
  questions: z.array(quizQuestionResultSchema).length(quizQuestionCount),
})

/** The quiz as the learner reads it, without the right choices. */
export const quizSchema = z.object({
  locale: z.enum(['fr', 'en']),
  questions: z
    .array(questionText.omit({ explanation: true }))
    .length(quizQuestionCount),
  /** Passed once: the lesson counts for its tool from then on. */
  passed: z.boolean(),
  /** The last attempt of the account, corrected again; null before any. */
  attempt: quizAttemptSchema.nullable(),
})

export type QuizSource = z.infer<typeof quizSourceSchema>
export type QuizQuestionSource = z.infer<typeof quizQuestionSourceSchema>
export type QuizAnswers = z.infer<typeof quizAnswersSchema>
export type QuizAttempt = z.infer<typeof quizAttemptSchema>
export type Quiz = z.infer<typeof quizSchema>
