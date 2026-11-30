import { Alert, Button, Stack } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

export function LessonCompletion({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
}: Props) {
  const { t, i18n } = useTranslation('curriculum')
  const queryClient = useQueryClient()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const queryKey = [
    'lesson-completion',
    userId,
    courseSlug,
    moduleSlug,
    lessonSlug,
  ]
  const status = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      client.getLessonCompletion(courseSlug, moduleSlug, lessonSlug, signal),
    retry: false,
  })
  const completion = useMutation({
    mutationFn: () => client.completeLesson(courseSlug, moduleSlug, lessonSlug),
    async onSuccess(data) {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, data)
      void queryClient.invalidateQueries({ queryKey: ['skills', userId] })
      void queryClient.invalidateQueries({
        queryKey: ['learning-history', userId],
      })
    },
  })

  return (
    <Stack spacing={3}>
      <QueryState
        loading={status.isPending}
        loadingText={t('loadingCompletion')}
        error={status.error}
        fetching={status.isFetching}
        retry={() => void status.refetch()}
      />
      {status.data?.completedAt ? (
        <Alert severity="success" role="status">
          {t('finished')}
        </Alert>
      ) : (
        status.isSuccess && (
          <>
            <QueryState
              loading={false}
              loadingText=""
              error={completion.error}
              fetching={completion.isPending}
              retry={() => completion.mutate()}
            />
            {!completion.isError && (
              <Button
                variant="contained"
                onClick={() => completion.mutate()}
                disabled={completion.isPending}
                sx={{
                  alignSelf: 'flex-start',
                  minHeight: designTokens.touchSize,
                }}
              >
                {t(completion.isPending ? 'savingCompletion' : 'markComplete')}
              </Button>
            )}
          </>
        )
      )}
    </Stack>
  )
}
