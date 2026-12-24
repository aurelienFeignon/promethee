import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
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

/** Progress of the signed-in learner in each published course. */
export function useLearningProgress(userId: string | undefined) {
  const { client } = useClient()
  return useQuery({
    queryKey: ['learning-progress', userId],
    queryFn: ({ signal }) => client.getLearningProgress(signal),
    enabled: Boolean(userId),
    retry: false,
  })
}

/** Lesson the signed-in learner can resume, in the interface language. */
export function useLearningResume(userId: string | undefined) {
  const { language, client } = useClient()
  return useQuery({
    queryKey: ['learning-resume', userId, language],
    queryFn: ({ signal }) => client.getLearningResume(signal),
    enabled: Boolean(userId),
    retry: false,
  })
}

/**
 * Marks the progress and the lesson to resume as stale after the learner
 * completed a lesson, moved a bookmark or answered an exercise.
 */
export function invalidateLearnerActivity(
  queryClient: QueryClient,
  userId: string,
) {
  for (const key of ['learning-progress', 'learning-resume'])
    void queryClient.invalidateQueries({ queryKey: [key, userId] })
}
