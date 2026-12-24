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

function lessonActivity(lesson: ProgressLesson) {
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

/** Lesson and module counts of each course, with its latest activity. */
export function summarizeProgress(courses: ProgressCourse[]): LearningProgress {
  return {
    courses: courses.map((course) => ({
      ...counts(course.slug, courseLessons(course)),
      lastActivityAt:
        latest(courseLessons(course).map(lessonActivity))?.toISOString() ??
        null,
      modules: course.modules.map((module) =>
        counts(module.slug, module.lessons),
      ),
    })),
  }
}

/**
 * Lesson to resume. The most recently moved bookmark of an unfinished lesson
 * wins when it is the latest activity of the account. Otherwise it is the
 * lesson of the most recently active course that still has an unfinished
 * one: its most recently bookmarked unfinished lesson, or else its first
 * unfinished lesson. A bookmark saved before its date was
 * recorded is older than any dated activity and is only kept when nothing
 * else applies. Ties keep the catalogue order.
 */
export function findResume(courses: ProgressCourse[]) {
  let bookmarked: ProgressLesson | undefined
  for (const lesson of courses.flatMap(courseLessons)) {
    const bookmark = lesson.bookmarks[0]
    if (!bookmark || isCompleted(lesson)) continue
    const best = bookmarked?.bookmarks[0]?.updatedAt
    if (
      !bookmarked ||
      (bookmark.updatedAt && (!best || bookmark.updatedAt > best))
    )
      bookmarked = lesson
  }
  const resume = (lesson: ProgressLesson) => {
    const step = lesson.bookmarks[0]?.step ?? null
    return {
      reason: step === null ? ('NEXT_LESSON' as const) : ('BOOKMARK' as const),
      lessonId: lesson.id,
      step,
    }
  }

  const active = courses
    .map((course) => ({
      course,
      activity: latest(courseLessons(course).map(lessonActivity)),
    }))
    .filter(({ activity }) => activity)
    .sort((a, b) => b.activity!.getTime() - a.activity!.getTime())
  const moved = bookmarked?.bookmarks[0]?.updatedAt
  if (
    bookmarked &&
    (!active.length || (moved && moved >= active[0]!.activity!))
  )
    return resume(bookmarked)
  for (const { course } of active) {
    const unfinished = courseLessons(course).filter(
      (lesson) => !isCompleted(lesson),
    )
    // The lesson the learner is working on comes before one they skipped.
    const marked = unfinished
      .filter((lesson) => lesson.bookmarks[0])
      .sort(
        (a, b) =>
          (b.bookmarks[0]!.updatedAt?.getTime() ?? -1) -
          (a.bookmarks[0]!.updatedAt?.getTime() ?? -1),
      )[0]
    const next = marked ?? unfinished[0]
    if (next) return resume(next)
  }
  return bookmarked ? resume(bookmarked) : null
}
