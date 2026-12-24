import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { maxArtifactPageSize } from '@promethee/api-client'
import type { ExerciseChoice } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import type { MobileClient } from '../api'
import type { LessonSlugs } from '../navigation'

/**
 * Queries of the courses and lessons, with the keys of the site
 * (`apps/web/src/features/curriculum`). Content follows the interface
 * language; learner data is keyed by the account.
 */
export interface Learner {
  client: MobileClient
  userId: string
}

export type LessonRef = Learner & LessonSlugs

function useLanguage() {
  const { i18n } = useTranslation()
  return resolveLocale(i18n.resolvedLanguage)
}

const slugs = ({ courseSlug, moduleSlug, lessonSlug }: LessonSlugs) =>
  [courseSlug, moduleSlug, lessonSlug] as const

export function useCatalog({ client }: Learner) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['catalog', language],
    queryFn: ({ signal }) => client.getCatalog(signal),
  })
}

export function useCourse({ client }: Learner, courseSlug: string) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['course', courseSlug, language],
    queryFn: ({ signal }) => client.getCourse(courseSlug, signal),
  })
}

export function useLearningProgress({ client, userId }: Learner) {
  return useQuery({
    queryKey: ['learning-progress', userId],
    queryFn: ({ signal }) => client.getLearningProgress(signal),
  })
}

export function useLearningResume({ client, userId }: Learner) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['learning-resume', userId, language],
    queryFn: ({ signal }) => client.getLearningResume(signal),
  })
}

/** Progress and lesson to resume are stale after any learner activity. */
export function invalidateLearnerActivity(
  queryClient: QueryClient,
  userId: string,
) {
  for (const key of ['learning-progress', 'learning-resume'])
    void queryClient.invalidateQueries({ queryKey: [key, userId] })
}

export function useLesson(lesson: LessonRef) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['lesson', ...slugs(lesson), language],
    queryFn: ({ signal }) => lesson.client.getLesson(...slugs(lesson), signal),
  })
}

const bookmarkKey = (lesson: LessonRef) => [
  'lesson-bookmark',
  lesson.userId,
  ...slugs(lesson),
]

export function useBookmark(lesson: LessonRef) {
  return useQuery({
    queryKey: bookmarkKey(lesson),
    queryFn: ({ signal }) =>
      lesson.client.getBookmark(...slugs(lesson), signal),
  })
}

/**
 * Moves the reading bookmark. The screen sends one write at a time, its
 * controls being disabled while it is pending, so the site's write queue
 * is not needed here.
 */
export function useSaveBookmark(lesson: LessonRef) {
  const queryClient = useQueryClient()
  const queryKey = bookmarkKey(lesson)
  return useMutation({
    mutationFn: (step: number) =>
      lesson.client.saveBookmark(...slugs(lesson), step),
    async onSuccess(data) {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, data)
      invalidateLearnerActivity(queryClient, lesson.userId)
    },
  })
}

const completionKey = (lesson: LessonRef) => [
  'lesson-completion',
  lesson.userId,
  ...slugs(lesson),
]

export function useCompletion(lesson: LessonRef) {
  return useQuery({
    queryKey: completionKey(lesson),
    queryFn: ({ signal }) =>
      lesson.client.getLessonCompletion(...slugs(lesson), signal),
  })
}

export function useCompleteLesson(lesson: LessonRef) {
  const queryClient = useQueryClient()
  const queryKey = completionKey(lesson)
  return useMutation({
    mutationFn: () => lesson.client.completeLesson(...slugs(lesson)),
    async onSuccess(data) {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, data)
      for (const key of ['skills', 'learning-rewards', 'learning-history'])
        void queryClient.invalidateQueries({
          queryKey: [key, lesson.userId],
        })
      invalidateLearnerActivity(queryClient, lesson.userId)
    },
  })
}

/** The exercise of a lesson with the last answer, and its answer mutation. */
export function useExercise(lesson: LessonRef) {
  const language = useLanguage()
  const queryClient = useQueryClient()
  const queryKey = ['exercise', lesson.userId, ...slugs(lesson), language]
  const exercise = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      lesson.client.getExercise(...slugs(lesson), signal),
  })
  const answer = useMutation({
    mutationFn: (selected: ExerciseChoice) =>
      lesson.client.answerExercise(...slugs(lesson), selected),
    async onSuccess(result) {
      await queryClient.cancelQueries({ queryKey })
      if (exercise.data)
        queryClient.setQueryData(queryKey, { ...exercise.data, result })
      // The other language keeps the previous answer until reloaded.
      void queryClient.invalidateQueries({ queryKey: queryKey.slice(0, -1) })
      void queryClient.invalidateQueries({
        queryKey: ['skills', lesson.userId],
      })
      invalidateLearnerActivity(queryClient, lesson.userId)
    },
  })
  return { exercise, answer, language }
}

/** The learner's latest STL files, offered as a lesson realization. */
export function useMyArtifacts({ client, userId }: Learner) {
  return useQuery({
    queryKey: ['artifacts', userId, 'mine'],
    queryFn: ({ signal }) =>
      client.listArtifacts(1, signal, {
        size: maxArtifactPageSize,
        mine: true,
      }),
    staleTime: 60_000,
  })
}

export function useRealization(lesson: LessonRef) {
  const queryClient = useQueryClient()
  const queryKey = ['lesson-realization', lesson.userId, ...slugs(lesson)]
  const current = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      lesson.client.getRealization(...slugs(lesson), signal),
  })
  const refresh = async (data: NonNullable<typeof current.data>) => {
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, data)
    void queryClient.invalidateQueries({
      queryKey: ['learning-history', lesson.userId],
    })
  }
  const save = useMutation({
    mutationFn: (artifactId: string) =>
      lesson.client.saveRealization(...slugs(lesson), artifactId),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: () => lesson.client.removeRealization(...slugs(lesson)),
    onSuccess: () => refresh({ realization: null }),
  })
  return { current, save, remove }
}
