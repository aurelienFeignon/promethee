import { printLessonPath, printSlipLessons } from '@promethee/contracts'
import type { PrintLessonNeed, PrintLessonRef } from '@promethee/contracts'
import type { CurriculumRepository } from '@promethee/database'
import { isAdult } from '../access/access.js'
import type { Actor } from '../access/access.js'

/** What the check of the lessons reads of the courses. */
export type SlicingLessonSource = Pick<
  CurriculumRepository,
  'findPublishedLessonId' | 'getCompletion'
>

/** The lessons a child still has to do, and the page of the first one. */
export interface MissingLessons {
  missing: PrintLessonNeed[]
  path: string
}

/**
 * The lessons `actor` must do first (ADR 0006, D6): the rules of the
 * workshop, starting a print and the slicing lesson, each met by one of
 * its lessons completed; null for an approved adult, or once all are
 * done. A completion is the child's word, no review of its adult. Without
 * a sure way to know, the answer is the prudent one: a lesson not
 * published counts as not done.
 */
export async function missingPrintLessons(
  curriculum: SlicingLessonSource,
  actor: Actor,
  now = new Date(),
): Promise<MissingLessons | null> {
  if (isAdult(actor)) return null
  const state = async (lesson: PrintLessonRef) => {
    const found = await curriculum.findPublishedLessonId(
      lesson.courseSlug,
      lesson.moduleSlug,
      lesson.lessonSlug,
      now,
    )
    return {
      lesson,
      published: Boolean(found),
      done: Boolean(
        found && (await curriculum.getCompletion(actor.id, found.id)),
      ),
    }
  }
  const needs = await Promise.all(
    printSlipLessons.map(async ({ id, lessons }) => ({
      id,
      lessons: await Promise.all(lessons.map(state)),
    })),
  )
  const missing = needs.filter(({ lessons }) => !lessons.some((l) => l.done))
  const [first] = missing
  if (!first) return null
  // The first lesson of the first need a child can open, published.
  const lesson =
    first.lessons.find(({ published }) => published) ?? first.lessons[0]!
  return {
    missing: missing.map(({ id }) => id),
    path: printLessonPath(lesson.lesson),
  }
}
