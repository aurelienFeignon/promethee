import type { LearningProgress, ProgressStatus } from '@promethee/contracts'
import type { CurriculumRepository } from '@promethee/database'

type ProgressCourse = Awaited<
  ReturnType<CurriculumRepository['listProgress']>
>[number]
type ProgressLesson = ProgressCourse['modules'][number]['lessons'][number]

function latest(dates: (Date | null | undefined)[]) {
  let result: Date | null = null
  for (const date of dates)
    if (date && (!result || date > result)) result = date
  return result
}

const isCompleted = (lesson: ProgressLesson) => lesson.completions.length > 0

/** Latest activity of a lesson. Reviewing a finished lesson does not count. */
function lessonActivity(lesson: ProgressLesson) {
  if (isCompleted(lesson)) return lesson.completions[0]!.completedAt
  return latest([
    lesson.completions[0]?.completedAt,
    lesson.bookmarks[0]?.updatedAt,
    lesson.exercise?.results[0]?.answeredAt,
  ])
}

/** A started lesson has a completion, a bookmark or an exercise answer. */
function isStarted(lesson: ProgressLesson) {
  return (
    isCompleted(lesson) ||
    lesson.bookmarks.length > 0 ||
    Boolean(lesson.exercise?.results.length)
  )
}

function counts(slug: string, lessons: ProgressLesson[]) {
  const completedLessons = lessons.filter(isCompleted).length
  const totalLessons = lessons.length
  let status: ProgressStatus = 'NOT_STARTED'
  if (totalLessons > 0 && completedLessons === totalLessons)
    status = 'COMPLETED'
  else if (lessons.some(isStarted)) status = 'IN_PROGRESS'
  return { slug, completedLessons, totalLessons, status }
}

const courseLessons = (course: ProgressCourse) =>
  course.modules.flatMap((module) => module.lessons)

/** Latest completion, bookmark move or exercise answer in a course. */
const courseActivity = (course: ProgressCourse) =>
  latest(courseLessons(course).map(lessonActivity))

/** Most recent first, entries without a date left out. */
function byLatest<T extends { at: Date | null }>(entries: T[]) {
  return entries
    .filter((entry): entry is T & { at: Date } => entry.at !== null)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
}

/** Lesson and module counts of each course and of its modules. */
export function summarizeProgress(courses: ProgressCourse[]): LearningProgress {
  return {
    courses: courses.map((course) => ({
      ...counts(course.slug, courseLessons(course)),
      modules: course.modules.map((module) =>
        counts(module.slug, module.lessons),
      ),
    })),
  }
}

/**
 * Lesson to resume, from the latest dated activity of the account. When it
 * happened in an unfinished lesson, that lesson continues, at its bookmark
 * if any. When it finished a lesson, the next unfinished lesson of that
 * course follows, else its most recently started unfinished lesson, else its
 * first unfinished one, then the other courses by activity. A bookmark saved before its date was recorded only counts when
 * nothing else applies. Reviewing a finished lesson does not move the
 * resume away from work in progress. Ties keep the catalogue order.
 */
export function findResume(courses: ProgressCourse[]) {
  const resume = (lesson: ProgressLesson) => ({
    lessonId: lesson.id,
    step: lesson.bookmarks[0]?.step ?? null,
  })
  const unfinishedIn = (course: ProgressCourse) =>
    courseLessons(course).filter((lesson) => !isCompleted(lesson))

  let current: { lesson: ProgressLesson; at: Date } | undefined
  let finished: { course: ProgressCourse; index: number; at: Date } | undefined
  for (const course of courses)
    courseLessons(course).forEach((lesson, index) => {
      if (isCompleted(lesson)) {
        const at = lesson.completions[0]!.completedAt
        if (!finished || at > finished.at) finished = { course, index, at }
        return
      }
      const at = lessonActivity(lesson)
      if (at && (!current || at > current.at)) current = { lesson, at }
    })

  if (current && (!finished || current.at >= finished.at))
    return resume(current.lesson)
  if (finished) {
    const lessons = courseLessons(finished.course)
    const after = lessons
      .slice(finished.index + 1)
      .find((lesson) => !isCompleted(lesson))
    const started = byLatest(
      unfinishedIn(finished.course).map((lesson) => ({
        lesson,
        at: lessonActivity(lesson),
      })),
    )[0]?.lesson
    const next = after ?? started ?? unfinishedIn(finished.course)[0]
    if (next) return resume(next)
  }
  if (current) return resume(current.lesson)
  const active = byLatest(
    courses.map((course) => ({ course, at: courseActivity(course) })),
  )
  for (const { course } of active) {
    const next = unfinishedIn(course)[0]
    if (next) return resume(next)
  }
  const legacy = courses
    .flatMap(courseLessons)
    .find((lesson) => lesson.bookmarks[0] && !isCompleted(lesson))
  return legacy ? resume(legacy) : null
}
