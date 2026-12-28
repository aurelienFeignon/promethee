import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  errorCode,
  quizIntroKey,
  quizQuestionCount,
  quizSummaryKey,
} from '@promethee/api-client'
import type { ExerciseChoice, QuizAnswers } from '@promethee/api-client'
import {
  Body,
  Button,
  MetaLabel,
  Message,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  Text,
} from '../components/ui'
import type { ViewRef } from '../components/ui'
import { useLaterFocus } from '../a11y'
import { space } from '../theme'
import { ChoiceQuestion } from './ChoiceQuestion'
import { FallbackNotice } from './parts'
import { useLanguage, useQuiz } from './queries'
import type { LessonRef } from './queries'

type Selection = ExerciseChoice | null
const blank: Selection[] = Array<Selection>(quizQuestionCount).fill(null)

/**
 * The quiz of a lesson, as on the site (ADR 0006, « Précisions des quiz »,
 * amended on 28/12): three questions, corrected by the API. Each question
 * is shown right or to review with its explanation; no score, no timer,
 * retries without limit. Its texts speak of a tool only when the lesson
 * opens one (`opensTool`). The quiz needs the network: without it and
 * without a quiz read, nothing is shown, the network notice telling why.
 */
export function LessonQuiz({
  lesson,
  completed,
}: {
  lesson: LessonRef
  /**
   * The lesson is completed: with the quiz passed, a lesson that opens a
   * tool counts for it.
   */
  completed: boolean
}) {
  const { t } = useTranslation('curriculum')
  const language = useLanguage()
  const { quiz, attempt: submit } = useQuiz(lesson)
  // The last attempt is shown with its corrections, until « Réessayer ».
  const [retrying, setRetrying] = useState(false)
  const [selection, setSelection] = useState<Selection[] | null>(null)
  // Where the screen reader's focus goes once the element is rendered.
  const [focusTarget, setFocusTarget] = useState<'result' | 'first' | null>(
    null,
  )
  const resultRef = useRef<ViewRef>(null)
  const firstChoiceRef = useRef<ViewRef>(null)
  const focusLater = useLaterFocus()
  const data = quiz.data
  const attempt = retrying ? null : (data?.attempt ?? null)
  // Passed once, the quiz stays passed, even when the last attempt was
  // corrected again against a revised quiz.
  const passed = Boolean(data?.passed)
  const summary = t(quizSummaryKey(passed, Boolean(data?.opensTool), completed))
  // The summary is told by one voice only, as on the site: TalkBack reads
  // it once it takes the focus. Neither an announcement nor a live region
  // doubles it.
  useEffect(() => {
    const target = (focusTarget === 'result' ? resultRef : firstChoiceRef)
      .current
    if (!focusTarget || !target) return
    focusLater(target)
    setFocusTarget(null)
  })
  if (data === null) return null
  if (!data && errorCode(quiz.error) === 'NETWORK_ERROR') return null
  const answers = selection ?? attempt?.answers ?? blank
  const answered = answers.every(Boolean)
  const busy = submit.busy
  // Sent from the button only, disabled until every question is answered.
  const send = () =>
    submit.run(answers as QuizAnswers['answers'], {
      onSuccess: () => {
        setRetrying(false)
        setSelection(null)
        setFocusTarget('result')
      },
    })
  const retry = () => {
    setRetrying(true)
    setSelection(blank)
    submit.reset()
    setFocusTarget('first')
  }
  return (
    <Panel>
      <SectionTitle
        tone="info"
        aside={
          (passed || attempt) && (
            <MetaLabel tone={passed ? 'success' : 'secondary'}>
              {t(passed ? 'quizPassed' : 'quizToReview')}
            </MetaLabel>
          )
        }
      >
        {t('quiz')}
      </SectionTitle>
      <QueryState query={quiz} loadingText={t('loadingQuiz')} />
      {data && (
        <>
          {data.locale !== language && <FallbackNotice />}
          <Body muted>{t(quizIntroKey(data.opensTool))}</Body>
          {data.questions.map((question, index) => {
            const result = attempt?.questions[index]
            return (
              <View key={index} style={{ gap: space(2) }}>
                <ChoiceQuestion
                  prompt={question.prompt}
                  choices={question.choices}
                  value={answers[index] ?? null}
                  disabled={Boolean(attempt) || busy}
                  firstChoiceRef={index === 0 ? firstChoiceRef : undefined}
                  onChange={(choice) =>
                    setSelection(
                      answers.map((value, position) =>
                        position === index ? choice : value,
                      ),
                    )
                  }
                />
                {result && (
                  // Amber rather than red: a wrong answer is a step. A note
                  // read in its place, as role="note" on the site.
                  <Message
                    live={false}
                    tone={result.correct ? 'success' : 'warning'}
                  >
                    <Text style={{ fontWeight: '700' }}>
                      {t(result.correct ? 'quizRight' : 'quizToReview')}
                    </Text>
                    {!result.correct && `\n${result.explanation}`}
                  </Message>
                )}
              </View>
            )
          })}
          {submit.isError && <RequestError error={submit.error} />}
          {attempt ? (
            <>
              <Message
                ref={resultRef}
                live={false}
                tone={passed ? 'success' : 'warning'}
              >
                {summary}
              </Message>
              {!attempt.passed && (
                <Button label={t('quizRetry')} onPress={retry} />
              )}
            </>
          ) : (
            <>
              <Button
                label={t(busy ? 'quizChecking' : 'quizSubmit')}
                disabled={!answered || busy}
                hint={answered ? undefined : t('quizAnswerAll')}
                onPress={send}
              />
              {!answered && <Body muted>{t('quizAnswerAll')}</Body>}
            </>
          )}
        </>
      )}
    </Panel>
  )
}
