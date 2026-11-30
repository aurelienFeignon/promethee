import { useId, useState } from 'react'
import { Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
  stepTitles: string[]
  contentLanguage: string
}

export function ReadingBookmark({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
  stepTitles,
  contentLanguage,
}: Props) {
  const { t, i18n } = useTranslation('curriculum')
  const id = useId()
  const queryClient = useQueryClient()
  const [editedStep, setEditedStep] = useState<number | null>(null)
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const key = ['lesson-bookmark', userId, courseSlug, moduleSlug, lessonSlug]
  const bookmark = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      client.getBookmark(courseSlug, moduleSlug, lessonSlug, signal),
    retry: false,
  })
  const saved = bookmark.data?.step
  const current = saved && saved <= stepTitles.length ? saved : undefined
  const step = editedStep ?? current ?? 1
  const save = useMutation({
    mutationFn: (value: number) =>
      client.saveBookmark(courseSlug, moduleSlug, lessonSlug, value),
    async onSuccess(data) {
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData(key, data)
      setEditedStep(null)
    },
  })

  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <Typography id={id} component="h2" variant="h5">
          {t('bookmarkTitle')}
        </Typography>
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
                save.mutate(step)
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
              retry={() => save.mutate(save.variables ?? step)}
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
