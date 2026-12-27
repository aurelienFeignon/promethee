import type { Ref } from 'react'
import { View } from 'react-native'
import { choiceIds } from '@promethee/api-client'
import type { ExerciseChoice } from '@promethee/api-client'
import { Choice, Text } from '../components/ui'
import type { ViewRef } from '../components/ui'
import { space, usePalette } from '../theme'

/**
 * A question of three lettered choices, as a group of radio buttons named
 * by the question: the exercise of a lesson and each question of a quiz.
 * `firstChoiceRef` lets the screen move the screen reader's focus to the
 * first choice.
 */
export function ChoiceQuestion({
  prompt,
  choices,
  value,
  onChange,
  disabled,
  firstChoiceRef,
}: {
  prompt: string
  choices: Record<ExerciseChoice, string>
  value: ExerciseChoice | null
  onChange: (choice: ExerciseChoice) => void
  disabled: boolean
  firstChoiceRef?: Ref<ViewRef>
}) {
  const palette = usePalette()
  return (
    <>
      <Text
        style={{
          color: palette.text,
          fontSize: 20,
          fontWeight: '700',
          lineHeight: 28,
        }}
      >
        {prompt}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={prompt}
        style={{ gap: space(2) }}
      >
        {choiceIds.map((choice, index) => (
          <Choice
            key={choice}
            ref={index === 0 ? firstChoiceRef : undefined}
            badge={choice.toUpperCase()}
            label={choices[choice]}
            checked={value === choice}
            disabled={disabled}
            onPress={() => onChange(choice)}
          />
        ))}
      </View>
    </>
  )
}
