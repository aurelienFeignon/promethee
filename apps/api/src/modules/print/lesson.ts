import { printSlipLesson } from '@promethee/contracts'
import type { CurriculumRepository } from '@promethee/database'
import { isAdult } from '../access/access.js'
import type { Actor } from '../access/access.js'

/** What the check of the slicing lesson reads of the courses. */
export type SlicingLessonSource = Pick<
  CurriculumRepository,
  'findPublishedLessonId' | 'getCompletion'
>

/**
 * Whether `actor` must do the OrcaSlicer lesson first (ADR 0006, D6): any
 * account but an approved adult that has not completed « Choisir le
 * profil et trancher le cube ». Without a sure way to know, the answer is
 * the prudent one: a lesson not published counts as not done.
 */
export async function slicingLessonRequired(
  curriculum: SlicingLessonSource,
  actor: Actor,
  now = new Date(),
) {
  if (isAdult(actor)) return false
  const { courseSlug, moduleSlug, lessonSlug } = printSlipLesson
  const lesson = await curriculum.findPublishedLessonId(
    courseSlug,
    moduleSlug,
    lessonSlug,
    now,
  )
  if (!lesson) return true
  return !(await curriculum.getCompletion(actor.id, lesson.id))
}
