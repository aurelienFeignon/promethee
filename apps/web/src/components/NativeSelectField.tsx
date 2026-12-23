import TextField, { type TextFieldProps } from '@mui/material/TextField'

/**
 * Outlined native select. Its first option may carry an empty value
 * ("Unassigned", "Choose a file"), which the field still displays: the label
 * therefore always stays above the value instead of covering it.
 */
export function NativeSelectField({
  slotProps,
  ...props
}: Omit<TextFieldProps, 'select' | 'slotProps'> & {
  slotProps?: { input?: { sx?: object } }
}) {
  return (
    <TextField
      {...props}
      select
      slotProps={{
        ...slotProps,
        select: { native: true },
        inputLabel: { shrink: true },
      }}
    />
  )
}
