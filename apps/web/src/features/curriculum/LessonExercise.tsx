import { useId, useState } from 'react'
import { Alert, Button, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import type { ExerciseChoice } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { SectionTitle, MetaLabel } from '../../components/SectionTitle'
import { ExerciseQuestion } from './ExerciseQuestion'
import { FallbackNotice } from './FallbackNotice'
import { invalidateLearnerActivity } from './curriculumQueries'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

/**
 * The exercise of a lesson with the learner's last answer, and the mutation
 * that answers it. Shared by the lesson page and the step-by-step player.
 */
export function useLessonExercise({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
}: Props) {
  const { i18n } = useTranslation()
  const language = resolveLocale(i18n.resolvedLanguage)
  const queryClient = useQueryClient()
  const client = createApiClient({ getLanguage: () => language })
  const key = ['exercise', userId, courseSlug, moduleSlug, lessonSlug, language]
  const exercise = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      client.getExercise(courseSlug, moduleSlug, lessonSlug, signal),
    retry: false,
  })
  const submit = useMutation({
    mutationFn: (selected: ExerciseChoice) =>
      client.answerExercise(courseSlug, moduleSlug, lessonSlug, selected),
    async onSuccess(result) {
      await queryClient.cancelQueries({ queryKey: key })
      if (exercise.data)
        queryClient.setQueryData(key, { ...exercise.data, result })
      void queryClient.invalidateQueries({ queryKey: key.slice(0, -1) })
      void queryClient.invalidateQueries({ queryKey: ['skills', userId] })
      invalidateLearnerActivity(queryClient, userId)
    },
  })
  return { exercise, submit, language }
}

export function LessonExercise(props: Props) {
  const { t } = useTranslation('curriculum')
  const id = useId()
  const [selection, setSelection] = useState<ExerciseChoice | null>(null)
  const { exercise, submit, language } = useLessonExercise(props)
  const answer = (choice: ExerciseChoice) =>
    submit.mutate(choice, { onSuccess: () => setSelection(null) })
  if (exercise.isSuccess && !exercise.data) return null
  const data = exercise.data
  const selected = selection ?? data?.result?.selected ?? ''

  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <SectionTitle
          id={id}
          icon="quiz"
          tone="info"
          aside={
            data?.result && (
              <MetaLabel
                icon={data.result.correct ? 'check' : undefined}
                tone={data.result.correct ? 'success' : 'secondary'}
              >
                {t(
                  data.result.correct
                    ? 'exerciseValidated'
                    : 'exerciseToReview',
                )}
              </MetaLabel>
            )
          }
        >
          {t('exercise')}
        </SectionTitle>
        <QueryState
          loading={exercise.isPending}
          loadingText={t('loadingExercise')}
          error={exercise.error}
          fetching={exercise.isFetching}
          retry={() => void exercise.refetch()}
        />
        {data && (
          <>
            <FallbackNotice visible={data.locale !== language} />
            <Stack
              component="form"
              spacing={3}
              onSubmit={(event) => {
                event.preventDefault()
                if (
                  selected &&
                  selected !== data.result?.selected &&
                  !submit.isPending
                )
                  answer(selected)
              }}
            >
              <ExerciseQuestion
                id={id}
                prompt={data.prompt}
                labels={data.choices}
                locale={data.locale}
                value={selected}
                onChange={setSelection}
                disabled={submit.isPending}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={
                  !selected ||
                  selected === data.result?.selected ||
                  submit.isPending
                }
                size="large"
                sx={{
                  alignSelf: { xs: 'stretch', sm: 'flex-start' },
                  minHeight: designTokens.touchSize,
                }}
              >
                {t(submit.isPending ? 'savingCompletion' : 'submitAnswer')}
              </Button>
            </Stack>
            <QueryState
              loading={false}
              loadingText=""
              error={submit.error}
              fetching={submit.isPending}
              retry={() => {
                if (submit.variables) answer(submit.variables)
              }}
            />
            {data.result && selected === data.result.selected && (
              <Alert
                severity={data.result.correct ? 'success' : 'info'}
                role="status"
              >
                <Typography sx={{ fontWeight: 700 }}>
                  {t(data.result.correct ? 'correctAnswer' : 'incorrectAnswer')}
                </Typography>
                <Typography lang={data.locale}>
                  {data.result.explanation}
                </Typography>
              </Alert>
            )}
          </>
        )}
      </Stack>
    </SurfacePanel>
  )
}
