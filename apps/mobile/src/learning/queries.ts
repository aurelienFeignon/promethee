import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { errorCode } from '@promethee/api-client'
import type { ExerciseChoice, Quiz, QuizAnswers } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { editCache, kept, reads } from '../cache'
import type { MobileClient } from '../api'
import { useExclusive } from '../exclusive'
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

/**
 * Published content changes only with a new publication: it is kept for
 * 5 minutes, so that moving between lessons does not reload the course.
 * Learner data stays fresh, refreshed by the mutations below.
 */
export const contentStaleTime = 5 * 60_000

/** Language of the interface, which is also the language asked to the API. */
export function useLanguage() {
  const { i18n } = useTranslation()
  return resolveLocale(i18n.resolvedLanguage)
}

const slugs = ({ courseSlug, moduleSlug, lessonSlug }: LessonSlugs) =>
  [courseSlug, moduleSlug, lessonSlug] as const

/** Key of a learner's data about one lesson, as on the site. */
export const learnerLessonKey = (name: string, lesson: LessonRef) => [
  name,
  lesson.userId,
  ...slugs(lesson),
]

/**
 * Marks as stale the other languages of a read about a lesson: they keep
 * the previous answer until read again, the current one was just written.
 */
const invalidateOtherLanguages = (
  queryClient: QueryClient,
  prefix: QueryKey,
  language: string,
) =>
  void queryClient.invalidateQueries({
    queryKey: prefix,
    predicate: ({ queryKey }) => queryKey.at(-1) !== language,
  })

/** Learner data that every activity in a lesson makes stale. */
const activityKeys = ['learning-progress', 'learning-resume']

/**
 * Stores the answer of a write in place of the cached read, once any read
 * in flight is cancelled, then marks the learner data it changes as stale.
 */
async function applyWrite(
  queryClient: QueryClient,
  userId: string,
  queryKey: QueryKey,
  data: unknown,
  stale: string[],
) {
  await editCache(queryClient, queryKey, data)
  for (const key of stale)
    void queryClient.invalidateQueries({ queryKey: [key, userId] })
}

export function useCatalog({ client }: Learner) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['catalog', language],
    ...kept('courses.read'),
    queryFn: ({ signal }) => client.getCatalog(signal),
    staleTime: contentStaleTime,
  })
}

export function useCourse({ client }: Learner, courseSlug: string) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['course', courseSlug, language],
    ...kept('courses.read'),
    queryFn: ({ signal }) => client.getCourse(courseSlug, signal),
    staleTime: contentStaleTime,
  })
}

export function useLearningProgress({ client, userId }: Learner) {
  return useQuery({
    queryKey: ['learning-progress', userId],
    ...kept('courses.read'),
    queryFn: ({ signal }) => client.getLearningProgress(signal),
  })
}

export function useLearningResume({ client, userId }: Learner) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['learning-resume', userId, language],
    ...kept('courses.read'),
    queryFn: ({ signal }) => client.getLearningResume(signal),
  })
}

/** Badges and their dates, read once a completion may have earned some. */
export function useRewards({ client, userId }: Learner, enabled: boolean) {
  return useQuery({
    queryKey: ['learning-rewards', userId],
    ...kept('skills.read'),
    queryFn: ({ signal }) => client.getRewards(signal),
    enabled,
  })
}

export function useLesson(lesson: LessonRef) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['lesson', ...slugs(lesson), language],
    ...kept('courses.read'),
    queryFn: ({ signal }) => lesson.client.getLesson(...slugs(lesson), signal),
    staleTime: contentStaleTime,
  })
}

export function useBookmark(lesson: LessonRef) {
  return useQuery({
    queryKey: learnerLessonKey('lesson-bookmark', lesson),
    ...kept('courses.read'),
    queryFn: ({ signal }) =>
      lesson.client.getBookmark(...slugs(lesson), signal),
  })
}

/**
 * Moves the reading bookmark. The lesson screen sends one write at a time,
 * its bookmark controls being disabled while any is running, so the site's
 * write queue is not needed here.
 */
export function useSaveBookmark(lesson: LessonRef) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: (step: number) =>
        lesson.client.saveBookmark(...slugs(lesson), step),
      onSuccess: (data) =>
        applyWrite(
          queryClient,
          lesson.userId,
          learnerLessonKey('lesson-bookmark', lesson),
          data,
          activityKeys,
        ),
    }),
  )
}

export function useCompletion(lesson: LessonRef) {
  return useQuery({
    queryKey: learnerLessonKey('lesson-completion', lesson),
    ...kept('courses.read'),
    queryFn: ({ signal }) =>
      lesson.client.getLessonCompletion(...slugs(lesson), signal),
  })
}

export function useCompleteLesson(lesson: LessonRef) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: () => lesson.client.completeLesson(...slugs(lesson)),
      onSuccess: (data) =>
        applyWrite(
          queryClient,
          lesson.userId,
          learnerLessonKey('lesson-completion', lesson),
          data,
          ['skills', 'learning-rewards', 'learning-history', ...activityKeys],
        ),
    }),
  )
}

/** The exercise of a lesson with the last answer, and its answer mutation. */
export function useExercise(lesson: LessonRef) {
  const language = useLanguage()
  const queryClient = useQueryClient()
  const prefix = learnerLessonKey('exercise', lesson)
  const queryKey = [...prefix, language]
  const exercise = useQuery({
    queryKey,
    ...kept('courses.read'),
    queryFn: ({ signal }) =>
      lesson.client.getExercise(...slugs(lesson), signal),
  })
  const answer = useExclusive(
    useMutation({
      mutationFn: (selected: ExerciseChoice) =>
        lesson.client.answerExercise(...slugs(lesson), selected),
      async onSuccess(result) {
        await applyWrite(
          queryClient,
          lesson.userId,
          queryKey,
          exercise.data && { ...exercise.data, result },
          ['skills', ...activityKeys],
        )
        invalidateOtherLanguages(queryClient, prefix, language)
      },
    }),
  )
  return { exercise, answer }
}

/**
 * The quiz of a lesson (ADR 0006, « Précisions des quiz », amended on
 * 28/12), with the last attempt, and its attempt mutation. Neither is
 * kept on the phone: the attempt holds the child's answers, and the quiz
 * needs the network.
 */
export function useQuiz(lesson: LessonRef) {
  const language = useLanguage()
  const queryClient = useQueryClient()
  const prefix = learnerLessonKey('quiz', lesson)
  const defaultRetry = queryClient.getDefaultOptions().queries?.retry
  const queryKey = [...prefix, language]
  const quiz = useQuery({
    queryKey,
    ...reads('courses.read'),
    queryFn: ({ signal }) => lesson.client.getQuiz(...slugs(lesson), signal),
    // Without network, the quiz is not shown at once rather than loading
    // through the retries; other errors are retried as any read.
    retry: (count, error) =>
      errorCode(error) !== 'NETWORK_ERROR' &&
      typeof defaultRetry === 'number' &&
      count < defaultRetry,
  })
  const attempt = useExclusive(
    useMutation({
      mutationFn: (answers: QuizAnswers['answers']) =>
        lesson.client.attemptQuiz(...slugs(lesson), answers),
      async onSuccess(result) {
        // Passed once, the quiz stays passed.
        await editCache<Quiz | null>(queryClient, queryKey, (data) =>
          data
            ? { ...data, passed: data.passed || result.passed, attempt: result }
            : data,
        )
        invalidateOtherLanguages(queryClient, prefix, language)
      },
    }),
  )
  return { quiz, attempt }
}

export function useRealization(lesson: LessonRef) {
  const queryClient = useQueryClient()
  const queryKey = learnerLessonKey('lesson-realization', lesson)
  const current = useQuery({
    queryKey,
    ...kept('courses.read', 'progress.write', 'library.read'),
    queryFn: ({ signal }) =>
      lesson.client.getRealization(...slugs(lesson), signal),
  })
  const refresh = (data: NonNullable<typeof current.data>) =>
    applyWrite(queryClient, lesson.userId, queryKey, data, ['learning-history'])
  const save = useExclusive(
    useMutation({
      mutationFn: (artifactId: string) =>
        lesson.client.saveRealization(...slugs(lesson), artifactId),
      onSuccess: refresh,
    }),
  )
  const remove = useExclusive(
    useMutation({
      mutationFn: () => lesson.client.removeRealization(...slugs(lesson)),
      onSuccess: () => refresh({ realization: null }),
    }),
  )
  return { current, save, remove }
}
