import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'

interface LessonSlugs {
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

function useClient() {
  const { i18n } = useTranslation()
  const language = resolveLocale(i18n.resolvedLanguage)
  return { language, client: createApiClient({ getLanguage: () => language }) }
}

/**
 * A lesson in the interface language. `keepPrevious` keeps the text shown
 * while another language loads.
 */
export function useLessonQuery(
  { courseSlug, moduleSlug, lessonSlug }: LessonSlugs,
  { keepPrevious = false } = {},
) {
  const { language, client } = useClient()
  return useQuery({
    queryKey: ['lesson', courseSlug, moduleSlug, lessonSlug, language],
    queryFn: ({ signal }) =>
      client.getLesson(courseSlug, moduleSlug, lessonSlug, signal),
    placeholderData: keepPrevious ? keepPreviousData : undefined,
    retry: false,
  })
}

/** A course with its modules and lessons, in the interface language. */
export function useCourseQuery(courseSlug: string) {
  const { language, client } = useClient()
  return useQuery({
    queryKey: ['course', courseSlug, language],
    queryFn: ({ signal }) => client.getCourse(courseSlug, signal),
    retry: false,
  })
}
