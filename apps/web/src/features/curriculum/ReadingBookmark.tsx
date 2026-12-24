import { useId, useState } from 'react'
import { Button, Stack, Typography } from '@mui/material'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { SectionTitle } from '../../components/SectionTitle'
import { NativeSelectField } from '../../components/NativeSelectField'
import { invalidateLearnerActivity } from './curriculumQueries'

export interface LessonRef {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

interface Props extends LessonRef {
  stepTitles: string[]
  contentLanguage: string
}

export const bookmarkKey = ({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
}: LessonRef) => ['lesson-bookmark', userId, courseSlug, moduleSlug, lessonSlug]

/** The learner's saved reading bookmark for a lesson, shared by its panels. */
export function useBookmark(lesson: LessonRef) {
  const { i18n } = useTranslation()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  return useQuery({
    queryKey: bookmarkKey(lesson),
    queryFn: ({ signal }) =>
      client.getBookmark(
        lesson.courseSlug,
        lesson.moduleSlug,
        lesson.lessonSlug,
        signal,
      ),
    retry: false,
  })
}

/** Bookmark writes of each lesson, per query client: the tail and last id. */
const writeQueues = new WeakMap<
  QueryClient,
  Map<string, { tail: Promise<unknown>; latest: number }>
>()

/**
 * Runs the write after those already queued for the same bookmark. A write
 * overtaken by a newer one before its turn is dropped and resolves to null.
 */
function queueWrite<T>(
  queryClient: QueryClient,
  key: string,
  write: () => Promise<T>,
) {
  const queues = writeQueues.get(queryClient) ?? new Map()
  writeQueues.set(queryClient, queues)
  const queue = queues.get(key) ?? { tail: Promise.resolve(), latest: 0 }
  queues.set(key, queue)
  const id = ++queue.latest
  const run = queue.tail.then(() => (id === queue.latest ? write() : null))
  const release = () => {
    if (id === queue.latest) queues.delete(key)
  }
  queue.tail = run.then(release, release)
  return run
}

/**
 * Writes the reading bookmark. Every write of a lesson, from the player or
 * the lesson page, goes through one queue, so the latest one asked for is
 * the last applied. Its answer replaces the cached bookmark once any read
 * still in flight is cancelled, so that an older position cannot overwrite
 * it.
 */
export function useSaveBookmark(lesson: LessonRef) {
  const { i18n } = useTranslation()
  const queryClient = useQueryClient()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const key = bookmarkKey(lesson)
  return useMutation({
    mutationFn: (step: number) =>
      queueWrite(queryClient, JSON.stringify(key), async () => {
        const data = await client.saveBookmark(
          lesson.courseSlug,
          lesson.moduleSlug,
          lesson.lessonSlug,
          step,
        )
        // Applied before the next write is sent, to keep the answers in order.
        await queryClient.cancelQueries({ queryKey: key })
        queryClient.setQueryData(key, data)
        invalidateLearnerActivity(queryClient, lesson.userId)
        return data
      }),
  })
}

/** The saved step when it is still one of the lesson steps. */
export function bookmarkedStep(
  saved: number | null | undefined,
  count: number,
) {
  return saved && saved <= count ? saved : undefined
}

export function ReadingBookmark({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
  stepTitles,
  contentLanguage,
}: Props) {
  const { t } = useTranslation('curriculum')
  const id = useId()
  const [editedStep, setEditedStep] = useState<number | null>(null)
  const lesson = { userId, courseSlug, moduleSlug, lessonSlug }
  const bookmark = useBookmark(lesson)
  const current = bookmarkedStep(bookmark.data?.step, stepTitles.length)
  const step = editedStep ?? current ?? 1
  const save = useSaveBookmark(lesson)
  const submit = (value: number) =>
    save.mutate(value, { onSuccess: () => setEditedStep(null) })

  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <SectionTitle id={id} icon="bookmark" tone="primary">
          {t('bookmarkTitle')}
        </SectionTitle>
        <QueryState
          loading={bookmark.isPending}
          loadingText={t('loadingCompletion')}
          error={bookmark.error}
          fetching={bookmark.isFetching}
          retry={() => void bookmark.refetch()}
        />
        {bookmark.isSuccess && (
          <>
            <Stack
              component="form"
              spacing={2}
              onSubmit={(event) => {
                event.preventDefault()
                submit(step)
              }}
            >
              <NativeSelectField
                id={`${id}-step`}
                label={t('bookmarkStep')}
                value={step}
                disabled={save.isPending}
                onChange={(event) => setEditedStep(Number(event.target.value))}
              >
                {stepTitles.map((title, index) => (
                  <option lang={contentLanguage} key={index} value={index + 1}>
                    {title}
                  </option>
                ))}
              </NativeSelectField>
              <Button
                type="submit"
                variant="outlined"
                disabled={save.isPending || step === current}
                sx={{
                  alignSelf: 'flex-start',
                  minHeight: designTokens.touchSize,
                }}
              >
                {t(save.isPending ? 'savingCompletion' : 'saveBookmark')}
              </Button>
            </Stack>
            <QueryState
              loading={false}
              loadingText=""
              error={save.error}
              fetching={save.isPending}
              retry={() => submit(save.variables ?? step)}
            />
            {save.isSuccess && (
              <Typography role="status">{t('bookmarkSaved')}</Typography>
            )}
            {current && (
              <Button
                href={`#lesson-step-${current}`}
                sx={{
                  alignSelf: 'flex-start',
                  minHeight: designTokens.touchSize,
                }}
              >
                {t('resumeReading', { step: current })}
              </Button>
            )}
          </>
        )}
      </Stack>
    </SurfacePanel>
  )
}
