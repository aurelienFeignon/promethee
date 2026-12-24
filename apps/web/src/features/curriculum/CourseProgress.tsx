import { LinearProgress, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { ProgressStatus } from '@promethee/api-client'
import type { WorkshopIconName } from '../../components/WorkshopIcon'
import { monoFontFamily } from '../../theme'
import { MetaLabel, type SectionTone } from '../../components/SectionTitle'

export const statusPresentation: Record<
  ProgressStatus,
  { icon: WorkshopIconName; tone?: SectionTone }
> = {
  NOT_STARTED: { icon: 'paths' },
  IN_PROGRESS: { icon: 'play', tone: 'primary' },
  COMPLETED: { icon: 'check', tone: 'success' },
}

/** Status chip: the text carries the state, the tint only reinforces it. */
export function ProgressStatusLabel({ status }: { status: ProgressStatus }) {
  const { t } = useTranslation('curriculum')
  return (
    <MetaLabel {...statusPresentation[status]}>
      {t('progressStatus', { status })}
    </MetaLabel>
  )
}

interface Counts {
  completedLessons: number
  totalLessons: number
  status: ProgressStatus
}

/** Status, « 3/8 leçons » and a bar named by the full count. */
export function LessonProgress({ progress }: { progress: Counts }) {
  const { t } = useTranslation('curriculum')
  const { completedLessons: completed, totalLessons: total } = progress
  return (
    <Stack spacing={2}>
      <Stack
        direction="row"
        spacing={2}
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: 'wrap' }}
      >
        <ProgressStatusLabel status={progress.status} />
        <Typography
          component="span"
          sx={{
            fontFamily: monoFontFamily,
            fontSize: '0.8125rem',
            fontWeight: 600,
            color: 'text.secondary',
          }}
        >
          {t('lessonsProgress', { completed, total })}
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={Math.round((completed / Math.max(total, 1)) * 100)}
        aria-label={t('lessonsProgressLabel', { completed, total })}
        color={progress.status === 'COMPLETED' ? 'success' : 'primary'}
      />
    </Stack>
  )
}
