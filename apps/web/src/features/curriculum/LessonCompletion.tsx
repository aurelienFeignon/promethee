import { Alert, Button, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { WorkshopIcon } from '../../components/WorkshopIcon'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

const completionKey = ({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
}: Props) => ['lesson-completion', userId, courseSlug, moduleSlug, lessonSlug]

/** Whether and when the learner finished the lesson. */
export function useCompletionStatus(lesson: Props) {
  const { i18n } = useTranslation()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  return useQuery({
    queryKey: completionKey(lesson),
    queryFn: ({ signal }) =>
      client.getLessonCompletion(
        lesson.courseSlug,
        lesson.moduleSlug,
        lesson.lessonSlug,
        signal,
      ),
    retry: false,
  })
}

export function LessonCompletion(props: Props) {
  const { userId, courseSlug, moduleSlug, lessonSlug } = props
  const { t, i18n } = useTranslation(['curriculum', 'skills'])
  const queryClient = useQueryClient()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const queryKey = completionKey(props)
  const status = useCompletionStatus(props)
  const completion = useMutation({
    mutationFn: () => client.completeLesson(courseSlug, moduleSlug, lessonSlug),
    async onSuccess(data) {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, data)
      void queryClient.invalidateQueries({ queryKey: ['skills', userId] })
      void queryClient.invalidateQueries({
        queryKey: ['learning-rewards', userId],
      })
      void queryClient.invalidateQueries({
        queryKey: ['learning-history', userId],
      })
      for (const key of ['learning-progress', 'learning-resume'])
        void queryClient.invalidateQueries({ queryKey: [key, userId] })
    },
  })

  const rewards = useQuery({
    queryKey: ['learning-rewards', userId],
    queryFn: ({ signal }) => client.getRewards(signal),
    enabled: completion.isSuccess,
    retry: false,
  })
  const unlocked = completion.data?.completedAt
    ? (rewards.data?.badges.filter(
        ({ earnedAt }) => earnedAt === completion.data.completedAt,
      ) ?? [])
    : []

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
        <>
          <Alert severity="success" role="status">
            {t('finished')}
          </Alert>
          {unlocked.length > 0 && (
            <Alert severity="success" role="status">
              {unlocked.map(({ id }) => (
                <Typography key={id}>
                  {t('skills:badgeUnlocked', {
                    badge: t(`skills:rewards.${id}.title`),
                  })}
                </Typography>
              ))}
            </Alert>
          )}
          <Button
            component={Link}
            to="/progress"
            sx={{ alignSelf: 'flex-start' }}
          >
            {t('skills:viewRewards')}
          </Button>
        </>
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
                size="large"
                fullWidth
                endIcon={<WorkshopIcon icon="check" />}
                sx={{
                  minHeight: designTokens.touchSize + 16,
                  borderRadius: `${designTokens.radius.card}px`,
                  fontSize: '1.125rem',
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
