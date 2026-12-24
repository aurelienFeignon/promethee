import { Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { ProgressStatus } from '@promethee/api-client'
import type { WorkshopIconName } from '../../components/WorkshopIcon'
import { monoMetaSx } from '../../theme'
import { MetaLabel, type SectionTone } from '../../components/SectionTitle'
import { LessonsBar } from './ProgressBars'

export interface StatusPresentation {
  icon: WorkshopIconName
  tone?: SectionTone
}

export const statusPresentation: Record<ProgressStatus, StatusPresentation> = {
  NOT_STARTED: { icon: 'paths' },
  IN_PROGRESS: { icon: 'play', tone: 'primary' },
  COMPLETED: { icon: 'check', tone: 'success' },
}

/** Status chip: the text carries the state, the tint only reinforces it. */
function ProgressStatusLabel({ status }: { status: ProgressStatus }) {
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
          sx={{ ...monoMetaSx, color: 'text.secondary' }}
        >
          {t('lessonsProgress', { completed, total })}
        </Typography>
      </Stack>
      <LessonsBar
        completed={completed}
        total={total}
        done={progress.status === 'COMPLETED'}
      />
    </Stack>
  )
}
