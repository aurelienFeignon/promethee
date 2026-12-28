import { z } from 'zod'
import { choiceIds, choiceQuestionTextSchema } from './exercise.js'
import { contentLocaleSchema, slugSchema } from './curriculum.js'

/**
 * The quiz of a lesson (ADR 0006, « Précisions des quiz » and amendment of
 * 28/12): three questions of three choices, on any lesson. Passed with all
 * three right in one attempt; retries are unlimited, no score is shown.
 * Only the quiz of a lesson that opens a tool (`printSlipLessons`,
 * `circuitLessons`) gates that tool, once the lesson is completed and its
 * quiz passed. Elsewhere it checks understanding: it blocks nothing and
 * gives neither points nor badges.
 */
export const quizQuestionCount = 3

const questionText = choiceQuestionTextSchema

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
  locale: contentLocaleSchema,
  questions: z
    .array(questionText.omit({ explanation: true }))
    .length(quizQuestionCount),
  /**
   * The lesson opens a tool of the workshop: its quiz, passed, counts for
   * that tool. False on any other lesson, where the quiz gates nothing.
   * Added on 28/12: older apps ignore it.
   */
  opensTool: z.boolean(),
  /** Passed once: from then on, a lesson that opens a tool counts for it. */
  passed: z.boolean(),
  /** The last attempt of the account, corrected again; null before any. */
  attempt: quizAttemptSchema.nullable(),
})

export type QuizSource = z.infer<typeof quizSourceSchema>
export type QuizQuestionSource = z.infer<typeof quizQuestionSourceSchema>
export type QuizAnswers = z.infer<typeof quizAnswersSchema>
export type QuizAttempt = z.infer<typeof quizAttemptSchema>
export type Quiz = z.infer<typeof quizSchema>
