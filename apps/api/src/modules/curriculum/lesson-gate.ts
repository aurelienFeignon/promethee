import { lessonPath } from '@promethee/contracts'
import type { LessonNeeds, LessonRef } from '@promethee/contracts'
import type { CurriculumRepository } from '@promethee/database'
import { isAdult } from '../access/access.js'
import type { Actor } from '../access/access.js'
import { sendError } from '../replies.js'

/** What the check of the lessons reads of the courses. */
export type LessonSource = Pick<
  CurriculumRepository,
  'findPublishedLessonId' | 'getCompletion' | 'getQuizPass'
>

/** The lessons a child still has to do, and the page of the first one. */
export interface MissingLessons<Need extends string = string> {
  missing: Need[]
  path: string
}

/**
 * The lessons `actor` must do first among `needs`, each met by one of its
 * lessons done; null for an approved adult, or once all are done. A lesson
 * is done once completed and, when a quiz is published for it, its quiz
 * passed (ADR 0006, « Précisions des quiz »). Without a published quiz,
 * the completion is enough: the child's word, no review of its adult.
 * Without a sure way to know, the answer is the prudent one: a lesson not
 * published counts as not done. The print slip (T8) and the check of a
 * diagram (T9) read it.
 */
export async function missingLessons<Need extends string>(
  curriculum: LessonSource,
  actor: Actor,
  needs: LessonNeeds<Need>,
  now = new Date(),
): Promise<MissingLessons<Need> | null> {
  if (isAdult(actor)) return null
  const state = async (lesson: LessonRef) => {
    const found = await curriculum.findPublishedLessonId(
      lesson.courseSlug,
      lesson.moduleSlug,
      lesson.lessonSlug,
      now,
    )
    if (!found) return { lesson, published: false, done: false }
    const [completion, quiz] = await Promise.all([
      curriculum.getCompletion(actor.id, found.id),
      curriculum.getQuizPass(actor.id, found.id),
    ])
    return {
      lesson,
      published: true,
      done: Boolean(completion) && (!quiz || quiz.results.length > 0),
    }
  }
  const states = await Promise.all(
    needs.map(async ({ id, lessons }) => ({
      id,
      lessons: await Promise.all(lessons.map(state)),
    })),
  )
  const missing = states.filter(({ lessons }) => !lessons.some((l) => l.done))
  const [first] = missing
  if (!first) return null
  // The first lesson a child can open, published, of the first need that
  // has one: a need whose lessons are not published yet stays missing,
  // and its link would lead nowhere.
  const lesson =
    missing
      .flatMap(({ lessons }) => lessons)
      .find(({ published }) => published) ?? first.lessons[0]!
  return {
    missing: missing.map(({ id }) => id),
    path: lessonPath(lesson.lesson),
  }
}

/** The refusal of a tool whose lessons a child has not done: 409. */
export const sendLessonsRequired = (
  reply: Parameters<typeof sendError>[0],
  { missing, path }: MissingLessons,
) =>
  sendError(reply, 409, 'LESSON_REQUIRED', {
    missing: missing.join(','),
    path,
  })
