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
export interface MissingLessons<Need extends string = PrintLessonNeed> {
  missing: Need[]
  path: string
}

/** Lessons a child does first, each need met by one of its lessons. */
type LessonNeeds<Need extends string> = readonly {
  id: Need
  lessons: readonly PrintLessonRef[]
}[]

/**
 * The lessons `actor` must do first among `needs`, each met by one of its
 * lessons completed; null for an approved adult, or once all are done. A
 * completion is the child's word, no review of its adult. Without a sure
 * way to know, the answer is the prudent one: a lesson not published
 * counts as not done. The print slip (T8) and the check of a diagram
 * (T9) read it.
 */
export async function missingLessons<Need extends string>(
  curriculum: SlicingLessonSource,
  actor: Actor,
  needs: LessonNeeds<Need>,
  now = new Date(),
): Promise<MissingLessons<Need> | null> {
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
  const states = await Promise.all(
    needs.map(async ({ id, lessons }) => ({
      id,
      lessons: await Promise.all(lessons.map(state)),
    })),
  )
  const missing = states.filter(({ lessons }) => !lessons.some((l) => l.done))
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

/**
 * The lessons of the print slip `actor` must do first (ADR 0006, D6):
 * the rules of the workshop, starting a print and the slicing lesson.
 */
export const missingPrintLessons = (
  curriculum: SlicingLessonSource,
  actor: Actor,
  now = new Date(),
) => missingLessons(curriculum, actor, printSlipLessons, now)
