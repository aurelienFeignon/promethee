import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { audienceIncludes } from '@promethee/api-client'
import type { Audience, ProgressStatus } from '@promethee/api-client'
import { MetaLabel, Notice, ProgressBar, Wrap } from '../components/ui'
import { space } from '../theme'
import { audienceLabel, statusTone } from './presentation'

/** Audience of a course, and a marker when it suits the learner's age. */
export function CourseAudience({
  audience,
  learnerAge = null,
}: {
  audience: Audience | null
  learnerAge?: number | null
}) {
  const { t } = useTranslation('curriculum')
  if (!audience) return null
  return (
    <Wrap>
      <MetaLabel>{audienceLabel(t, audience)}</MetaLabel>
      {audienceIncludes(audience, learnerAge) && (
        <MetaLabel tone="success">{t('suitedToAge')}</MetaLabel>
      )}
    </Wrap>
  )
}

/** Status, « 3/8 leçons » and a bar named by the full count. */
export function LessonProgress({
  progress: { completedLessons: completed, totalLessons: total, status },
}: {
  progress: {
    completedLessons: number
    totalLessons: number
    status: ProgressStatus
  }
}) {
  const { t } = useTranslation('curriculum')
  return (
    <View style={{ gap: space(2) }}>
      <Wrap>
        <MetaLabel tone={statusTone[status]}>
          {t('progressStatus', { status })}
        </MetaLabel>
        <MetaLabel>{t('lessonsProgress', { completed, total })}</MetaLabel>
      </Wrap>
      <ProgressBar
        label={t('lessonsProgressLabel', { completed, total })}
        value={completed}
        max={total}
        tone={status === 'COMPLETED' ? 'success' : 'primary'}
      />
    </View>
  )
}

/** Says that the content shown is the French version. */
export function FallbackNotice({ visible }: { visible: boolean }) {
  const { t } = useTranslation('curriculum')
  return visible && <Notice>{t('frenchFallback')}</Notice>
}
