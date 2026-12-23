import { useEffect, useId, useRef, useState, type Ref } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { ExerciseChoice } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../../components/QueryState'
import { WorkshopIcon } from '../../../components/WorkshopIcon'
import { ExerciseQuestion } from '../ExerciseQuestion'
import type { useLessonExercise } from '../LessonExercise'
import { PlayerActions, playerButtonSx } from './PlayerActions'
import { sheetIn, springEasing } from './motion'

type Exercise = ReturnType<typeof useLessonExercise>
type Result = NonNullable<Exercise['submit']['data']>

/**
 * Final question of the player. Every answer is checked by the API and
 * answered in a bottom sheet: green when right, amber with the explanation
 * otherwise. The learner may try again as often as needed.
 */
export function PlayerQuiz({
  exercise: { exercise, submit, language },
  headingRef,
  reducedMotion,
  onBack,
  onDone,
}: {
  exercise: Exercise
  headingRef: Ref<HTMLHeadingElement>
  reducedMotion: boolean
  onBack: () => void
  onDone: () => void
}) {
  const { t } = useTranslation('curriculum')
  const id = useId()
  const [selection, setSelection] = useState<ExerciseChoice | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const firstChoice = useRef<HTMLInputElement>(null)
  const sheetAction = useRef<HTMLButtonElement>(null)
  const data = exercise.data
  const check = (choice: ExerciseChoice) =>
    submit.mutate(choice, { onSuccess: setResult })
  const retry = () => {
    setResult(null)
    setSelection(null)
  }
  // The checked button disappears: the focus goes to the sheet action,
  // then back to the first answer when the learner tries again.
  const answered = useRef(false)
  useEffect(() => {
    if (result) sheetAction.current?.focus()
    else if (answered.current) firstChoice.current?.focus()
    answered.current = result !== null
  }, [result])

  return (
    <Stack spacing={5}>
      <Typography
        component="h2"
        variant="h5"
        ref={headingRef}
        tabIndex={-1}
        sx={{ outline: 'none' }}
      >
        {t('playerQuizTitle')}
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
          <ExerciseQuestion
            id={id}
            prompt={data.prompt}
            labels={data.choices}
            locale={data.locale}
            value={selection ?? ''}
            onChange={setSelection}
            disabled={submit.isPending || result !== null}
            firstChoiceRef={firstChoice}
          />
          <QueryState
            loading={false}
            loadingText=""
            error={submit.error}
            fetching={submit.isPending}
            retry={() => check(submit.variables!)}
          />
          {result ? (
            <FeedbackSheet
              result={result}
              locale={data.locale}
              reducedMotion={reducedMotion}
              actionRef={sheetAction}
              onAction={result.correct ? onDone : retry}
            />
          ) : (
            <PlayerActions>
              <Button
                variant="outlined"
                onClick={onBack}
                startIcon={<WorkshopIcon icon="previous" />}
                sx={playerButtonSx}
              >
                {t('playerBack')}
              </Button>
              <Button
                variant="contained"
                disabled={!selection || submit.isPending}
                onClick={() => check(selection!)}
                sx={{ ...playerButtonSx, flex: 1 }}
              >
                {t(submit.isPending ? 'savingCompletion' : 'submitAnswer')}
              </Button>
            </PlayerActions>
          )}
        </>
      )}
    </Stack>
  )
}

function FeedbackSheet({
  result,
  locale,
  reducedMotion,
  actionRef,
  onAction,
}: {
  result: Result
  locale: string
  reducedMotion: boolean
  actionRef: Ref<HTMLButtonElement>
  onAction: () => void
}) {
  const { t } = useTranslation('curriculum')
  // Amber rather than red: a wrong answer is a step, not a fault.
  const tone = result.correct ? 'success' : 'warning'
  return (
    <PlayerActions
      sx={{
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 3,
        // Floats a little above the bottom edge, as a sheet.
        bottom: 12,
        px: { xs: 4, sm: 5 },
        py: 4,
        border: 2,
        borderColor: `${tone}.main`,
        borderRadius: `${designTokens.radius.card}px`,
        bgcolor: 'background.paper',
        backgroundImage: `linear-gradient(color-mix(in srgb, var(--mui-palette-${tone}-main) 14%, transparent), color-mix(in srgb, var(--mui-palette-${tone}-main) 14%, transparent))`,
        animation: reducedMotion
          ? 'none'
          : `${sheetIn} 380ms ${springEasing} both`,
      }}
    >
      <Stack
        role="status"
        direction="row"
        spacing={3}
        sx={{ alignItems: 'flex-start' }}
      >
        <Box
          aria-hidden="true"
          sx={{
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            width: 40,
            height: 40,
            borderRadius: '50%',
            bgcolor: `${tone}.main`,
            color: `${tone}.contrastText`,
          }}
        >
          <WorkshopIcon icon={result.correct ? 'check' : 'hint'} />
        </Box>
        <Stack spacing={1} sx={{ minWidth: 0 }}>
          <Typography variant="h6" color={`${tone}.main`}>
            {t(result.correct ? 'correctAnswer' : 'playerAlmost')}
          </Typography>
          <Typography lang={locale}>{result.explanation}</Typography>
        </Stack>
      </Stack>
      <Button
        ref={actionRef}
        variant="contained"
        color={tone}
        onClick={onAction}
        endIcon={result.correct ? <WorkshopIcon icon="next" /> : undefined}
        sx={playerButtonSx}
      >
        {t(result.correct ? 'playerContinue' : 'playerRetry')}
      </Button>
    </PlayerActions>
  )
}
