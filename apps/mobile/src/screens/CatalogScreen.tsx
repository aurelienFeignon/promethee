import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { CourseProgress, CourseSummary } from '@promethee/api-client'
import { Body, Button, Panel, QueryState } from '../components/ui'
import {
  useCatalog,
  useLanguage,
  useLearningProgress,
} from '../learning/queries'
import type { Learner } from '../learning/queries'
import {
  CourseArt,
  CourseAudience,
  FallbackNotice,
  LessonProgress,
} from '../learning/parts'
import type { Navigate } from '../navigation'
import { space, usePalette } from '../theme'

/** Published courses with the learner's progress, as the site's catalogue. */
export function CatalogScreen({
  learner,
  learnerAge,
  navigate,
}: {
  learner: Learner
  learnerAge: number | null
  navigate: Navigate
}) {
  const { t } = useTranslation('curriculum')
  const catalog = useCatalog(learner)
  const progress = useLearningProgress(learner)
  const progressOf = (slug: string) =>
    progress.data?.courses.find((course) => course.slug === slug)
  return (
    <>
      <QueryState query={catalog} loadingText={t('loading')} />
      {/* The catalogue stays readable when the progress fails. */}
      {progress.isError && (
        <QueryState query={progress} loadingText={t('loading')} />
      )}
      {catalog.data?.length === 0 && (
        <Panel>
          <Body>{t('empty')}</Body>
        </Panel>
      )}
      {catalog.data?.map((course) => (
        <CourseCard
          key={course.slug}
          course={course}
          learnerAge={learnerAge}
          progress={progressOf(course.slug)}
          onOpen={() => navigate({ name: 'course', courseSlug: course.slug })}
        />
      ))}
    </>
  )
}

function CourseCard({
  course,
  learnerAge,
  progress,
  onOpen,
}: {
  course: CourseSummary
  learnerAge: number | null
  progress: CourseProgress | undefined
  onOpen: () => void
}) {
  const { t } = useTranslation('curriculum')
  const language = useLanguage()
  const palette = usePalette()
  return (
    <Panel>
      <CourseArt slug={course.slug} />
      <View style={{ gap: space(2) }}>
        <Text
          accessibilityRole="header"
          style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}
        >
          {course.title}
        </Text>
        <Body muted>{course.summary}</Body>
      </View>
      <CourseAudience audience={course.audience} learnerAge={learnerAge} />
      {course.locale !== language && <FallbackNotice />}
      {progress && <LessonProgress progress={progress} />}
      <Button
        variant="outlined"
        label={t('openCourse')}
        accessibilityLabel={`${t('openCourse')} · ${course.title}`}
        onPress={onOpen}
      />
    </Panel>
  )
}
