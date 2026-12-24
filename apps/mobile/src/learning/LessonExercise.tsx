import { useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { choiceIds } from '@promethee/api-client'
import type { ExerciseChoice } from '@promethee/api-client'
import {
  Button,
  Choice,
  MetaLabel,
  Message,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
} from '../components/ui'
import { space, usePalette } from '../theme'
import { FallbackNotice } from './parts'
import { useExercise, useLanguage } from './queries'
import type { LessonRef } from './queries'

/**
 * Multiple-choice question of the lesson. The API checks each answer and
 * returns its explanation; the last answer stays shown.
 */
export function LessonExercise({ lesson }: { lesson: LessonRef }) {
  const { t } = useTranslation('curriculum')
  const palette = usePalette()
  const [selection, setSelection] = useState<ExerciseChoice | null>(null)
  const language = useLanguage()
  const { exercise, answer } = useExercise(lesson)
  if (exercise.isSuccess && !exercise.data) return null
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
          <Text
            style={{
              color: palette.text,
              fontSize: 20,
              fontWeight: '700',
              lineHeight: 28,
            }}
          >
            {data.prompt}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={data.prompt}
            style={{ gap: space(2) }}
          >
            {choiceIds.map((choice) => (
              <Choice
                key={choice}
                badge={choice.toUpperCase()}
                label={data.choices[choice]}
                checked={selected === choice}
                disabled={answer.isPending}
                onPress={() => setSelection(choice)}
              />
            ))}
          </View>
          <Button
            label={t(answer.isPending ? 'savingCompletion' : 'submitAnswer')}
            disabled={
              !selected || selected === result?.selected || answer.isPending
            }
            onPress={() =>
              selected &&
              answer.mutate(selected, { onSuccess: () => setSelection(null) })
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
