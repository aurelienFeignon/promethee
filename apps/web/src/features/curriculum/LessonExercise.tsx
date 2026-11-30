import { useId, useState } from 'react'
import {
  Alert,
  Button,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import type { ExerciseChoice } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

const choices = ['a', 'b', 'c'] as const

export function LessonExercise({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
}: Props) {
  const { t, i18n } = useTranslation('curriculum')
  const language = resolveLocale(i18n.resolvedLanguage)
  const id = useId()
  const queryClient = useQueryClient()
  const [selection, setSelection] = useState<ExerciseChoice | null>(null)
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
      setSelection(null)
    },
  })
  if (exercise.isSuccess && !exercise.data) return null
  const data = exercise.data
  const selected = selection ?? data?.result?.selected ?? ''

  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <Typography id={id} component="h2" variant="h5">
          {t('exercise')}
        </Typography>
        <QueryState
          loading={exercise.isPending}
          loadingText={t('loadingExercise')}
          error={exercise.error}
          fetching={exercise.isFetching}
          retry={() => void exercise.refetch()}
        />
        {data && (
          <>
            {data.locale !== language && (
              <Alert severity="info">{t('frenchFallback')}</Alert>
            )}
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
                  submit.mutate(selected)
              }}
            >
              <FormControl component="fieldset" disabled={submit.isPending}>
                <FormLabel
                  id={`${id}-question`}
                  component="legend"
                  lang={data.locale}
                >
                  {data.prompt}
                </FormLabel>
                <RadioGroup
                  aria-labelledby={`${id}-question`}
                  name={`${id}-answer`}
                  value={selected}
                  onChange={(_event, value) => {
                    const option = choices.find((choice) => choice === value)
                    if (option) setSelection(option)
                  }}
                >
                  {choices.map((choice) => (
                    <FormControlLabel
                      key={choice}
                      value={choice}
                      control={<Radio />}
                      label={
                        <span lang={data.locale}>{data.choices[choice]}</span>
                      }
                    />
                  ))}
                </RadioGroup>
              </FormControl>
              <Button
                type="submit"
                variant="contained"
                disabled={
                  !selected ||
                  selected === data.result?.selected ||
                  submit.isPending
                }
                sx={{
                  alignSelf: 'flex-start',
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
                if (submit.variables) submit.mutate(submit.variables)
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
