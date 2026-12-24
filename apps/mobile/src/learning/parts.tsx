import { Image, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { audienceIncludes } from '@promethee/api-client'
import type { Audience, ProgressStatus } from '@promethee/api-client'
import { Message, MetaLabel, ProgressBar, Wrap } from '../components/ui'
import { radius, space } from '../theme'
import { audienceLabel, courseArt, statusTone } from './presentation'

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
export function FallbackNotice() {
  const { t } = useTranslation('curriculum')
  return <Message>{t('frenchFallback')}</Message>
}

/**
 * Illustration of a course from the Stitch mockups, across the top of its
 * panel (`Panel`, padding of 4 steps). Decorative, as on the site.
 */
export function CourseArt({ slug }: { slug: string }) {
  const art = courseArt.get(slug)
  if (art === undefined) return null
  return (
    <Image
      testID={`course-art-${slug}`}
      source={art}
      accessible={false}
      importantForAccessibility="no"
      resizeMode="cover"
      style={{
        height: 180,
        margin: -space(4),
        marginBottom: 0,
        borderTopLeftRadius: radius.card,
        borderTopRightRadius: radius.card,
      }}
    />
  )
}
