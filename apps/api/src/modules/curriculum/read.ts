import { contentLocaleSchema, stepTextsSchema } from '@promethee/contracts'
import type {
  ContentLocale,
  Course,
  CourseSummary,
  Lesson,
} from '@promethee/contracts'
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

/** The lesson in `language`, each step with its figure or null. */
export async function readLesson(
  repository: Pick<CurriculumRepository, 'getLessonReading'>,
  { courseSlug, moduleSlug, lessonSlug }: LessonRef,
  language: ContentLocale,
  now = new Date(),
): Promise<Served<Lesson> | null> {
  const lesson = await repository.getLessonReading(
    courseSlug,
    moduleSlug,
    lessonSlug,
    now,
  )
  if (!lesson) return null
  const { title, summary, locale, steps, figures } = selectText(
    lesson.translations,
    language,
  )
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
        const figure = figures.find((entry) => entry.step === index + 1)
        return {
          ...step,
          figure: figure ? { svg: figure.svg, alt: figure.alt } : null,
        }
      }),
    },
    locales: [locale],
  }
}
