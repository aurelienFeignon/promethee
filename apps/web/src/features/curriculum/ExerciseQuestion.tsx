import type { Ref } from 'react'
import {
  Box,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
} from '@mui/material'
import type { ExerciseChoice } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { monoFontFamily } from '../../theme'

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
        fontFamily: monoFontFamily,
        fontSize: '0.875rem',
        fontWeight: 700,
      }}
    >
      {checked ? <WorkshopIcon icon="check" /> : letter.toUpperCase()}
    </Box>
  )
}

/**
 * Question of a lesson exercise as a fieldset of lettered answer tiles.
 * Native radio buttons keep the name, the arrow keys and the focus.
 */
export function ExerciseQuestion({
  id,
  prompt,
  labels,
  locale,
  value,
  onChange,
  disabled = false,
  firstChoiceRef,
}: {
  id: string
  prompt: string
  labels: Record<ExerciseChoice, string>
  locale: string
  value: ExerciseChoice | ''
  onChange: (choice: ExerciseChoice) => void
  disabled?: boolean
  /** Receives the first radio button, to bring the focus back to it. */
  firstChoiceRef?: Ref<HTMLInputElement>
}) {
  return (
    <FormControl component="fieldset" disabled={disabled}>
      <FormLabel
        id={`${id}-question`}
        component="legend"
        lang={locale}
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
        {prompt}
      </FormLabel>
      <RadioGroup
        sx={{ gap: 2 }}
        aria-labelledby={`${id}-question`}
        name={`${id}-answer`}
        value={value}
        onChange={(_event, selected) => {
          const option = choices.find((choice) => choice === selected)
          if (option) onChange(option)
        }}
      >
        {choices.map((choice, index) => (
          <FormControlLabel
            key={choice}
            value={choice}
            control={
              <Radio
                icon={<ChoiceBadge letter={choice} />}
                checkedIcon={<ChoiceBadge letter={choice} checked />}
                slotProps={{
                  input: { ref: index === 0 ? firstChoiceRef : undefined },
                }}
              />
            }
            sx={choiceSx}
            label={<span lang={locale}>{labels[choice]}</span>}
          />
        ))}
      </RadioGroup>
    </FormControl>
  )
}
