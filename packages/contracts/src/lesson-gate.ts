import type { LessonRef } from './projects.js'

/**
 * The lessons a child does first before a tool of the workshop (ADR 0006,
 * T8 and T9): each need is met by one of its lessons completed. A
 * completion is the child's word; a lesson not published counts as not
 * done.
 */
export type LessonNeeds<Need extends string = string> = readonly {
  id: Need
  lessons: readonly LessonRef[]
}[]

/** The page of a lesson, on the site. */
export const lessonPath = ({ courseSlug, moduleSlug, lessonSlug }: LessonRef) =>
  `/paths/${courseSlug}/modules/${moduleSlug}/lessons/${lessonSlug}`

/** Every lesson a link of `LESSON_REQUIRED` may lead to, for `needs`. */
export const lessonPathsOf = (needs: LessonNeeds) =>
  needs.flatMap(({ lessons }) => lessons.map(lessonPath))
