import TextField from '@mui/material/TextField'
import type { TextFieldProps } from '@mui/material/TextField'
import { maxParentCodeInput } from '@promethee/api-client'

/**
 * The parent code typed on the child's device: hidden, numeric keypad,
 * never kept by the browser, at most the longest code.
 */
export function ParentCodeField(
  props: Omit<TextFieldProps, 'type' | 'autoComplete' | 'slotProps'>,
) {
  return (
    <TextField
      {...props}
      type="password"
      autoComplete="off"
      slotProps={{
        htmlInput: { inputMode: 'numeric', maxLength: maxParentCodeInput },
      }}
    />
  )
}
