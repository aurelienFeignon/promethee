import { LinearProgress } from '@mui/material'
import type { SxProps, Theme } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'

/** Whole percentage of `done` out of `total`; an empty total counts as one. */
export function percent(done: number, total: number) {
  return Math.round((done / Math.max(total, 1)) * 100)
}

/** Lessons completed out of a total, named by the full sentence. */
export function LessonsBar({
  completed,
  total,
  done = false,
  sx,
}: {
  completed: number
  total: number
  /** Everything is completed: the bar turns to the success colour. */
  done?: boolean
  sx?: SxProps<Theme>
}) {
  const { t } = useTranslation('curriculum')
  return (
    <LinearProgress
      variant="determinate"
      value={percent(completed, total)}
      aria-label={t('lessonsProgressLabel', { completed, total })}
      color={done ? 'success' : 'primary'}
      sx={sx}
    />
  )
}

/** Thick bar of the step reached in a lesson, named by its label. */
export function StepProgress({
  label,
  value,
}: {
  /** « Étape 2 sur 4 », also shown next to the bar. */
  label: string
  value: number
}) {
  return (
    <LinearProgress
      variant="determinate"
      value={value}
      aria-label={label}
      sx={{ height: 12 }}
    />
  )
}
