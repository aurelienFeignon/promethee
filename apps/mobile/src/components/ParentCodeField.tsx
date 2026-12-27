import type { ComponentProps } from 'react'
import { maxParentCodeInput } from '@promethee/api-client'
import { Field } from './ui'

/**
 * The parent code typed on the child's phone, as the site's field: hidden,
 * numeric keypad, out of the autofill and the suggestions of the keyboard,
 * at most the longest code. The screen keeps it in its state only.
 */
export function ParentCodeField(
  props: Omit<
    ComponentProps<typeof Field>,
    | 'secureTextEntry'
    | 'keyboardType'
    | 'autoComplete'
    | 'importantForAutofill'
    | 'autoCorrect'
    | 'autoCapitalize'
    | 'maxLength'
  >,
) {
  return (
    <Field
      {...props}
      secureTextEntry
      keyboardType="number-pad"
      autoComplete="off"
      importantForAutofill="no"
      autoCorrect={false}
      autoCapitalize="none"
      maxLength={maxParentCodeInput}
    />
  )
}
