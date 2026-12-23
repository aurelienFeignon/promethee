import { useId, useState } from 'react'
import {
  Alert,
  Box,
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
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { LessonSectionTitle, MetaLabel } from './LessonSectionTitle'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

const choices = ['a', 'b', 'c'] as const

/** Answer tile of the Stitch quiz: bordered row, highlighted when chosen. */
const choiceSx = {
  m: 0,
  px: 3,
  py: 2,
  gap: 1,
  minHeight: 56,
  alignItems: 'center',
  border: 1,
  borderColor: 'divider',
  borderRadius: `${designTokens.radius.base * 1.5}px`,
  bgcolor: 'action.hover',
  transition: 'border-color 150ms, background-color 150ms',
  '&:hover': { borderColor: 'text.secondary' },
  '&:has(input:checked)': {
    borderColor: 'primary.main',
    bgcolor:
      'color-mix(in srgb, var(--mui-palette-primary-main) 12%, transparent)',
  },
  '&:has(input:focus-visible)': {
    outline: '2px solid currentColor',
    outlineOffset: 2,
  },
  '& .MuiRadio-root': { p: 1, mr: 1 },
} as const

/** Letter of an answer, replaced by a check mark once chosen. */
function ChoiceBadge({
  letter,
  checked = false,
}: {
  letter: string
  checked?: boolean
}) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={{
        display: 'grid',
        placeItems: 'center',
        width: 32,
        height: 32,
        borderRadius: `${designTokens.radius.base}px`,
        border: 1,
        borderColor: checked ? 'primary.main' : 'divider',
        bgcolor: checked ? 'primary.main' : 'background.paper',
        color: checked ? 'primary.contrastText' : 'text.secondary',
        fontFamily: `"${designTokens.font.mono}", ui-monospace, monospace`,
        fontSize: '0.875rem',
        fontWeight: 700,
      }}
    >
      {checked ? <WorkshopIcon icon="check" /> : letter.toUpperCase()}
    </Box>
  )
}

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
        <LessonSectionTitle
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
        </LessonSectionTitle>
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
                  sx={{
                    mb: 3,
                    color: 'text.primary',
                    fontFamily: `"${designTokens.font.heading} Variable", system-ui, sans-serif`,
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    lineHeight: 1.4,
                    '&.Mui-focused': { color: 'text.primary' },
                  }}
                >
                  {data.prompt}
                </FormLabel>
                <RadioGroup
                  sx={{ gap: 2 }}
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
                      control={
                        <Radio
                          icon={<ChoiceBadge letter={choice} />}
                          checkedIcon={<ChoiceBadge letter={choice} checked />}
                        />
                      }
                      sx={choiceSx}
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
