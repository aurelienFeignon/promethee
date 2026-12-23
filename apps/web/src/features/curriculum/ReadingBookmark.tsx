import { useId, useState } from 'react'
import { Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { LessonSectionTitle } from './LessonSectionTitle'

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

/**
 * Writes the reading bookmark. The answer replaces the cached bookmark once
 * any read still in flight is cancelled, so that an older position cannot
 * overwrite it.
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
      client.saveBookmark(
        lesson.courseSlug,
        lesson.moduleSlug,
        lesson.lessonSlug,
        step,
      ),
    async onSuccess(data) {
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData(key, data)
    },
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
        <LessonSectionTitle id={id} icon="bookmark" tone="primary">
          {t('bookmarkTitle')}
        </LessonSectionTitle>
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
              <TextField
                id={`${id}-step`}
                select
                label={t('bookmarkStep')}
                value={step}
                disabled={save.isPending}
                slotProps={{ select: { native: true } }}
                onChange={(event) => setEditedStep(Number(event.target.value))}
              >
                {stepTitles.map((title, index) => (
                  <option lang={contentLanguage} key={index} value={index + 1}>
                    {title}
                  </option>
                ))}
              </TextField>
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
