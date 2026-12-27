import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ExerciseChoice } from '@promethee/api-client'
import {
  Button,
  MetaLabel,
  Message,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  Text,
} from '../components/ui'
import { ChoiceQuestion } from './ChoiceQuestion'
import { FallbackNotice } from './parts'
import { useExercise, useLanguage } from './queries'
import type { LessonRef } from './queries'

/**
 * Multiple-choice question of the lesson. The API checks each answer and
 * returns its explanation; the last answer stays shown.
 */
export function LessonExercise({ lesson }: { lesson: LessonRef }) {
  const { t } = useTranslation('curriculum')
  const [selection, setSelection] = useState<ExerciseChoice | null>(null)
  const language = useLanguage()
  const { exercise, answer } = useExercise(lesson)
  if (exercise.data === null) return null
  const data = exercise.data
  const result = data?.result
  const selected = selection ?? result?.selected ?? null
  return (
    <Panel>
      <SectionTitle
        tone="info"
        aside={
          result && (
            <MetaLabel tone={result.correct ? 'success' : 'secondary'}>
              {t(result.correct ? 'exerciseValidated' : 'exerciseToReview')}
            </MetaLabel>
          )
        }
      >
        {t('exercise')}
      </SectionTitle>
      <QueryState query={exercise} loadingText={t('loadingExercise')} />
      {data && (
        <>
          {data.locale !== language && <FallbackNotice />}
          <ChoiceQuestion
            prompt={data.prompt}
            choices={data.choices}
            value={selected}
            onChange={setSelection}
            disabled={answer.busy}
          />
          <Button
            label={t(answer.busy ? 'savingCompletion' : 'submitAnswer')}
            disabled={!selected || selected === result?.selected || answer.busy}
            onPress={() =>
              selected &&
              answer.run(selected, { onSuccess: () => setSelection(null) })
            }
          />
          {answer.isError && <RequestError error={answer.error} />}
          {result && selected === result.selected && (
            // Amber rather than red: a wrong answer is a step, not a fault.
            <Message tone={result.correct ? 'success' : 'warning'}>
              <Text style={{ fontWeight: '700' }}>
                {t(result.correct ? 'correctAnswer' : 'incorrectAnswer')}
              </Text>
              {'\n'}
              {result.explanation}
            </Message>
          )}
        </>
      )}
    </Panel>
  )
}
