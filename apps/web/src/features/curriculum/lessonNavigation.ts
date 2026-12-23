import type { createApiClient } from '@promethee/api-client'
import { lessonPath } from './lessonPath'

type Client = ReturnType<typeof createApiClient>
type Course = Awaited<ReturnType<Client['getCourse']>>
export type Lesson = Awaited<ReturnType<Client['getLesson']>>

export interface LessonLink {
  path: string
  title: string
  locale: string
}

export interface LessonPlace {
  moduleTitle: string
  moduleLocale: string
  /** 1-based position of the lesson in its module. */
  position: number
  /** Number of lessons in the module. */
  count: number
  previous: LessonLink | null
  next: LessonLink | null
}

/**
 * Locates a lesson in its published course: its module, its position and
 * the neighbouring lessons, in reading order across modules.
 */
export function locateLesson(
  course: Course,
  moduleSlug: string,
  lessonSlug: string,
): LessonPlace | null {
  const ordered = course.modules.flatMap((module) =>
    module.lessons.map((lesson, index) => ({ module, lesson, index })),
  )
  const at = ordered.findIndex(
    ({ module, lesson }) =>
      module.slug === moduleSlug && lesson.slug === lessonSlug,
  )
  if (at < 0) return null
  const { module, index } = ordered[at]!
  const link = (entry: (typeof ordered)[number] | undefined) =>
    entry
      ? {
          path: lessonPath(course.slug, entry.module.slug, entry.lesson.slug),
          title: entry.lesson.title,
          locale: entry.lesson.locale,
        }
      : null
  return {
    moduleTitle: module.title,
    moduleLocale: module.locale,
    position: index + 1,
    count: module.lessons.length,
    previous: link(ordered[at - 1]),
    next: link(ordered[at + 1]),
  }
}
