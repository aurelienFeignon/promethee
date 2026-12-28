import { contentLocaleSchema, stepTextsSchema } from '@promethee/contracts'
import type {
  ContentLocale,
  Course,
  CourseSummary,
  Lesson,
} from '@promethee/contracts'
import { figuresByStep } from '@promethee/database'
import type { CurriculumRepository } from '@promethee/database'

/** The text in `language`, French otherwise: the reference of the content. */
export function selectText<T extends { locale: string }>(
  values: T[],
  language: ContentLocale,
) {
  const value =
    values.find(({ locale }) => locale === language) ??
    values.find(({ locale }) => locale === 'fr')
  if (!value) throw new Error('Published curriculum has no French translation')
  return { ...value, locale: contentLocaleSchema.parse(value.locale) }
}

export function audienceOf(course: {
  minAge: number | null
  maxAge: number | null
}) {
  return course.minAge === null
    ? null
    : { minAge: course.minAge, maxAge: course.maxAge }
}

/** A read of published content and the languages it was served in. */
export interface Served<T> {
  value: T
  locales: ContentLocale[]
}

/**
 * Reads of the published curriculum, shared by the routes and the
 * assistant's tools. They never read an exercise: a step holds its title
 * and its instruction only, never an answer.
 */
export async function readCatalog(
  repository: Pick<CurriculumRepository, 'listPublished'>,
  language: ContentLocale,
  now = new Date(),
): Promise<Served<CourseSummary[]>> {
  const value = (await repository.listPublished(now)).map((course) => {
    const { title, summary, locale } = selectText(course.translations, language)
    return {
      slug: course.slug,
      title,
      summary,
      locale,
      audience: audienceOf(course),
    }
  })
  return { value, locales: value.map(({ locale }) => locale) }
}

export async function readCourse(
  repository: Pick<CurriculumRepository, 'getPublished'>,
  slug: string,
  language: ContentLocale,
  now = new Date(),
): Promise<Served<Course> | null> {
  const course = await repository.getPublished(slug, now)
  if (!course) return null
  const { title, summary, locale } = selectText(course.translations, language)
  const locales = [locale]
  const modules = course.modules.map((module) => {
    const text = selectText(module.translations, language)
    locales.push(text.locale)
    return {
      slug: module.slug,
      title: text.title,
      locale: text.locale,
      lessons: module.lessons.map((lesson) => {
        const { title, locale } = selectText(lesson.translations, language)
        locales.push(locale)
        return { slug: lesson.slug, minutes: lesson.minutes, title, locale }
      }),
    }
  })
  return {
    value: {
      slug: course.slug,
      title,
      summary,
      locale,
      audience: audienceOf(course),
      modules,
    },
    locales,
  }
}

export interface LessonRef {
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

interface StoredLesson {
  slug: string
  minutes: number
  translations: {
    locale: string
    title: string
    summary: string
    steps: unknown
    figures?: { step: number; alt: string; svg: string }[]
  }[]
}

/**
 * The lesson in `language`. A step carries `figure` only when it has one:
 * an APK built before the figures reads its steps strictly.
 */
function serveLesson(
  lesson: StoredLesson,
  { courseSlug, moduleSlug }: LessonRef,
  language: ContentLocale,
): Served<Lesson> {
  const {
    title,
    summary,
    locale,
    steps,
    figures = [],
  } = selectText(lesson.translations, language)
  const byStep = figuresByStep(figures)
  return {
    value: {
      courseSlug,
      moduleSlug,
      slug: lesson.slug,
      minutes: lesson.minutes,
      title,
      summary,
      locale,
      steps: stepTextsSchema.parse(steps).map((step, index) => {
        const figure = byStep.get(index + 1)
        return figure
          ? { ...step, figure: { svg: figure.svg, alt: figure.alt } }
          : step
      }),
    },
    locales: [locale],
  }
}

/** The lesson as its page shows it, figures included. */
export async function readLesson(
  repository: Pick<CurriculumRepository, 'getLessonReading'>,
  ref: LessonRef,
  language: ContentLocale,
  now = new Date(),
): Promise<Served<Lesson> | null> {
  const { courseSlug, moduleSlug, lessonSlug } = ref
  const lesson = await repository.getLessonReading(
    courseSlug,
    moduleSlug,
    lessonSlug,
    language,
    now,
  )
  return lesson && serveLesson(lesson, ref, language)
}

/** The texts of the lesson only, for the assistant: never an SVG. */
export async function readLessonText(
  repository: Pick<CurriculumRepository, 'getPublishedLesson'>,
  ref: LessonRef,
  language: ContentLocale,
  now = new Date(),
): Promise<Served<Lesson> | null> {
  const { courseSlug, moduleSlug, lessonSlug } = ref
  const lesson = await repository.getPublishedLesson(
    courseSlug,
    moduleSlug,
    lessonSlug,
    now,
  )
  return lesson && serveLesson(lesson, ref, language)
}
