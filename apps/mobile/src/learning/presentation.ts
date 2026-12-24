import type { TFunction } from 'i18next'
import type { Audience, Course, ProgressStatus } from '@promethee/api-client'
import type { Tone } from '../components/ui'
import type { LessonSlugs } from '../navigation'
import freecadArt from '../../assets/stitch/freecad.jpg'
import printingArt from '../../assets/stitch/3d-printing.jpg'
import electronicsArt from '../../assets/stitch/electronics.jpg'

/**
 * Illustrations of the courses, by slug, as `courseArt` of the site
 * (`apps/web/src/features/curriculum/coursePresentation.ts`). The files are
 * copies of `apps/web/src/assets/stitch`: an app does not import another.
 */
export const courseArt = new Map([
  ['freecad', freecadArt],
  ['3d-printing', printingArt],
  ['electronics', electronicsArt],
])

/** Localized label of a course audience, such as « Dès 9 ans ». */
export function audienceLabel(t: TFunction, { minAge, maxAge }: Audience) {
  if (maxAge === null) return t('curriculum:audienceFrom', { minAge })
  if (maxAge === minAge) return t('curriculum:audienceExact', { age: minAge })
  return t('curriculum:audienceRange', { minAge, maxAge })
}

/** Tint of a progress status; the text always carries the state. */
export const statusTone: Record<ProgressStatus, Tone | undefined> = {
  NOT_STARTED: undefined,
  IN_PROGRESS: 'primary',
  COMPLETED: 'success',
}

export interface LessonLink extends LessonSlugs {
  title: string
}

export interface LessonPlace {
  moduleTitle: string
  /** 1-based position of the lesson in its module. */
  position: number
  /** Number of lessons in the module. */
  count: number
  previous: LessonLink | null
  next: LessonLink | null
}

/**
 * Locates a lesson in its published course: its module, its position and
 * the neighbouring lessons in reading order across modules, as the site's
 * `locateLesson` does.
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
          courseSlug: course.slug,
          moduleSlug: entry.module.slug,
          lessonSlug: entry.lesson.slug,
          title: entry.lesson.title,
        }
      : null
  return {
    moduleTitle: module.title,
    position: index + 1,
    count: module.lessons.length,
    previous: link(ordered[at - 1]),
    next: link(ordered[at + 1]),
  }
}

/** The saved step when it is still one of the lesson steps. */
export function bookmarkedStep(
  saved: number | null | undefined,
  count: number,
) {
  return saved && saved <= count ? saved : undefined
}

/**
 * Steps done, as on the site: those before the furthest step reached, or
 * all of them once the lesson is completed.
 */
export function doneSteps(
  furthestStep: number | null | undefined,
  count: number,
  completed: boolean,
) {
  return completed ? count : Math.min((furthestStep ?? 1) - 1, count)
}

/**
 * What ticking a step records. The API counts as done the steps before the
 * furthest one reached, like the site's step-by-step player moving on: a
 * step is ticked by moving the bookmark to the next one. The last step has
 * no next one, so ticking it completes the lesson.
 */
export function tickStep(
  step: number,
  count: number,
): { bookmark: number } | { complete: true } {
  return step < count ? { bookmark: step + 1 } : { complete: true }
}

/** Lessons with an illustrated first sketch and its FreeCAD help. */
export function isFirstFreeCADLesson({
  courseSlug,
  moduleSlug,
  lessonSlug,
}: LessonSlugs) {
  return (
    courseSlug === 'freecad' &&
    moduleSlug === 'discovery' &&
    lessonSlug === 'first-sketch'
  )
}
