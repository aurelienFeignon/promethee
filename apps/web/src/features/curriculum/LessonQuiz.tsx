import { useEffect, useId, useRef, useState } from 'react'
import { Alert, Button, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  createApiClient,
  quizIntroKey,
  quizQuestionCount,
  quizSummaryKey,
} from '@promethee/api-client'
import type { ExerciseChoice, Quiz, QuizAnswers } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { SectionTitle, MetaLabel } from '../../components/SectionTitle'
import { ExerciseQuestion } from './ExerciseQuestion'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
  /**
   * The lesson is completed: with the quiz passed, a lesson that opens a
   * tool counts for it.
   */
  completed: boolean
}

type Selection = ExerciseChoice | ''
const blank: Selection[] = Array<Selection>(quizQuestionCount).fill('')

/**
 * The quiz of a lesson (ADR 0006, « Précisions des quiz », amended on
 * 28/12): three questions, corrected by the API. Each question is shown
 * right or to review with its explanation; no score, no timer, retries
 * without limit. Its texts speak of a tool only when the lesson opens one
 * (`opensTool`): elsewhere, the quiz checks understanding and gates
 * nothing.
 */
export function LessonQuiz({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
  completed,
}: Props) {
  const { t, i18n } = useTranslation('curriculum')
  const language = resolveLocale(i18n.resolvedLanguage)
  const id = useId()
  const queryClient = useQueryClient()
  const client = createApiClient({ getLanguage: () => language })
  const key = ['quiz', userId, courseSlug, moduleSlug, lessonSlug, language]
  const quiz = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      client.getQuiz(courseSlug, moduleSlug, lessonSlug, signal),
    retry: false,
  })
  // The last attempt is shown with its corrections, until « Réessayer ».
  const [retrying, setRetrying] = useState(false)
  const [selection, setSelection] = useState<Selection[] | null>(null)
  // Where the focus goes once the element it names is rendered.
  const [focusTarget, setFocusTarget] = useState<'result' | 'first' | null>(
    null,
  )
  const resultRef = useRef<HTMLDivElement>(null)
  const firstChoiceRef = useRef<HTMLInputElement>(null)
  const submit = useMutation({
    mutationFn: (answers: QuizAnswers['answers']) =>
      client.attemptQuiz(courseSlug, moduleSlug, lessonSlug, answers),
    async onSuccess(attempt) {
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData<Quiz | null>(key, (data) =>
        data
          ? { ...data, passed: data.passed || attempt.passed, attempt }
          : data,
      )
      setRetrying(false)
      setSelection(null)
      void queryClient.invalidateQueries({ queryKey: key.slice(0, -1) })
      // The result is announced, and the focus moves to it.
      setFocusTarget('result')
    },
  })
  useEffect(() => {
    const target = (focusTarget === 'result' ? resultRef : firstChoiceRef)
      .current
    if (!focusTarget || !target) return
    target.focus()
    setFocusTarget(null)
  })
  if (quiz.isSuccess && !quiz.data) return null
  const data = quiz.data
  const attempt = retrying ? null : (data?.attempt ?? null)
  // Passed once, the quiz stays passed, even when the last attempt was
  // corrected again against a revised quiz.
  const passed = Boolean(data?.passed)
  const answers = selection ?? attempt?.answers ?? blank
  const answered = answers.every(Boolean)
  const send = () => {
    if (answered && !submit.isPending)
      submit.mutate(answers as QuizAnswers['answers'])
  }
  const retry = () => {
    setRetrying(true)
    setSelection(blank)
    submit.reset()
    setFocusTarget('first')
  }

  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <SectionTitle
          id={id}
          icon="quiz"
          tone="info"
          aside={
            data &&
            (data.passed || attempt) && (
              <MetaLabel
                icon={data.passed ? 'check' : undefined}
                tone={data.passed ? 'success' : 'secondary'}
              >
                {t(data.passed ? 'quizPassed' : 'quizToReview')}
              </MetaLabel>
            )
          }
        >
          {t('quiz')}
        </SectionTitle>
        <QueryState
          loading={quiz.isPending}
          loadingText={t('loadingQuiz')}
          error={quiz.error}
          fetching={quiz.isFetching}
          retry={() => void quiz.refetch()}
        />
        {data && (
          <Stack
            component="form"
            spacing={4}
            onSubmit={(event) => {
              event.preventDefault()
              send()
            }}
          >
            <Typography color="text.secondary">
              {t(quizIntroKey(data.opensTool))}
            </Typography>
            {data.questions.map((question, index) => {
              const result = attempt?.questions[index]
              return (
                <Stack key={index} spacing={2}>
                  <ExerciseQuestion
                    id={`${id}-${index}`}
                    prompt={question.prompt}
                    labels={question.choices}
                    locale={data.locale}
                    value={answers[index] ?? ''}
                    onChange={(choice) =>
                      setSelection(
                        answers.map((value, at) =>
                          at === index ? choice : value,
                        ),
                      )
                    }
                    disabled={Boolean(attempt) || submit.isPending}
                    firstChoiceRef={index === 0 ? firstChoiceRef : undefined}
                  />
                  {result && (
                    <Alert
                      role="note"
                      severity={result.correct ? 'success' : 'warning'}
                    >
                      <Typography sx={{ fontWeight: 700 }}>
                        {t(result.correct ? 'quizRight' : 'quizToReview')}
                      </Typography>
                      {!result.correct && (
                        <Typography lang={data.locale}>
                          {result.explanation}
                        </Typography>
                      )}
                    </Alert>
                  )}
                </Stack>
              )
            })}
            <QueryState
              loading={false}
              loadingText=""
              error={submit.error}
              fetching={submit.isPending}
              retry={send}
            />
            {attempt ? (
              <Stack spacing={3}>
                <Alert
                  ref={resultRef}
                  tabIndex={-1}
                  role="status"
                  severity={passed ? 'success' : 'warning'}
                >
                  {t(quizSummaryKey(passed, data.opensTool, completed))}
                </Alert>
                {!attempt.passed && (
                  <Button
                    variant="contained"
                    size="large"
                    onClick={retry}
                    sx={{
                      alignSelf: { xs: 'stretch', sm: 'flex-start' },
                      minHeight: designTokens.touchSize,
                    }}
                  >
                    {t('quizRetry')}
                  </Button>
                )}
              </Stack>
            ) : (
              <Stack spacing={1}>
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={!answered || submit.isPending}
                  aria-describedby={answered ? undefined : `${id}-help`}
                  sx={{
                    alignSelf: { xs: 'stretch', sm: 'flex-start' },
                    minHeight: designTokens.touchSize,
                  }}
                >
                  {t(submit.isPending ? 'quizChecking' : 'quizSubmit')}
                </Button>
                {!answered && (
                  <Typography
                    id={`${id}-help`}
                    variant="body2"
                    color="text.secondary"
                  >
                    {t('quizAnswerAll')}
                  </Typography>
                )}
              </Stack>
            )}
          </Stack>
        )}
      </Stack>
    </SurfacePanel>
  )
}
