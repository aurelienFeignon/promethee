import { Pressable, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { resolveLocale } from '@promethee/i18n'
import type { Course, CourseProgress } from '@promethee/api-client'
import {
  Body,
  MetaLabel,
  Panel,
  ProgressBar,
  QueryState,
  SectionTitle,
} from '../components/ui'
import { useCourse, useLearningProgress } from '../learning/queries'
import type { Learner } from '../learning/queries'
import {
  CourseAudience,
  FallbackNotice,
  LessonProgress,
} from '../learning/parts'
import { statusTone } from '../learning/presentation'
import type { Navigate } from '../navigation'
import { radius, space, touchSize, usePalette } from '../theme'

/** A course, the learner's progress and its modules with their lessons. */
export function CourseScreen({
  learner,
  courseSlug,
  navigate,
}: {
  learner: Learner
  courseSlug: string
  navigate: Navigate
}) {
  const { t, i18n } = useTranslation('curriculum')
  const palette = usePalette()
  const query = useCourse(learner, courseSlug)
  const progress = useLearningProgress(learner)
  const course = query.data
  const courseProgress = progress.data?.courses.find(
    ({ slug }) => slug === courseSlug,
  )
  const language = resolveLocale(i18n.resolvedLanguage)
  return (
    <>
      <QueryState query={query} loadingText={t('loading')} />
      {course && (
        <>
          <Panel>
            <Text
              style={{
                color: palette.primary,
                fontWeight: '700',
                fontSize: 13,
              }}
            >
              {t('catalog').toUpperCase()}
            </Text>
            <Text
              accessibilityRole="header"
              style={{ color: palette.text, fontSize: 24, fontWeight: '800' }}
            >
              {course.title}
            </Text>
            <Body muted>{course.summary}</Body>
            <CourseAudience audience={course.audience} />
            {courseProgress && <LessonProgress progress={courseProgress} />}
          </Panel>
          <FallbackNotice
            visible={
              course.locale !== language ||
              course.modules.some(
                (module) =>
                  module.locale !== language ||
                  module.lessons.some((lesson) => lesson.locale !== language),
              )
            }
          />
          {progress.isError && (
            <QueryState query={progress} loadingText={t('loading')} />
          )}
          <SectionTitle>{t('learningPath')}</SectionTitle>
          <ModulePath
            course={course}
            progress={courseProgress}
            navigate={navigate}
          />
        </>
      )}
    </>
  )
}

/**
 * Modules in order, each with its state in words, its lesson count and its
 * lessons as links. Without progress, the modules are only numbered.
 */
function ModulePath({
  course,
  progress,
  navigate,
}: {
  course: Course
  progress: CourseProgress | undefined
  navigate: Navigate
}) {
  const { t } = useTranslation('curriculum')
  const palette = usePalette()
  const states = new Map(progress?.modules.map((entry) => [entry.slug, entry]))
  return (
    <View style={{ gap: space(4) }}>
      {course.modules.map((module, index) => {
        const state = states.get(module.slug)
        const tone = state && statusTone[state.status]
        const current = state?.status === 'IN_PROGRESS'
        return (
          <View
            key={module.slug}
            style={{
              borderRadius: radius.card,
              borderWidth: 1,
              borderColor: current ? palette.primary : 'transparent',
            }}
          >
            <Panel>
              <Text
                style={{
                  color: tone ? palette[tone] : palette.muted,
                  fontWeight: '700',
                  fontSize: 13,
                }}
              >
                {(state
                  ? t('moduleStatus', {
                      position: index + 1,
                      status: state.status,
                    })
                  : t('moduleNumber', { position: index + 1 })
                ).toUpperCase()}
              </Text>
              <Text
                accessibilityRole="header"
                style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}
              >
                {module.title}
              </Text>
              {state && (
                <MetaLabel tone={tone}>
                  {t('lessonsProgress', {
                    completed: state.completedLessons,
                    total: state.totalLessons,
                  })}
                </MetaLabel>
              )}
              {current && (
                <ProgressBar
                  label={t('lessonsProgressLabel', {
                    completed: state.completedLessons,
                    total: state.totalLessons,
                  })}
                  value={state.completedLessons}
                  max={state.totalLessons}
                  height={6}
                />
              )}
              {module.lessons.map((lesson) => (
                <Pressable
                  key={lesson.slug}
                  accessibilityRole="link"
                  accessibilityLabel={`${lesson.title}, ${t('duration', { minutes: lesson.minutes })}`}
                  onPress={() =>
                    navigate({
                      name: 'lesson',
                      courseSlug: course.slug,
                      moduleSlug: module.slug,
                      lessonSlug: lesson.slug,
                    })
                  }
                  style={({ pressed }) => ({
                    minHeight: touchSize,
                    justifyContent: 'center',
                    paddingVertical: space(2),
                    paddingHorizontal: space(3),
                    borderRadius: radius.base,
                    backgroundColor: pressed ? palette.raised : 'transparent',
                    borderBottomWidth: 1,
                    borderBottomColor: palette.outline,
                  })}
                >
                  <Text style={{ color: palette.text, fontSize: 16 }}>
                    {lesson.title}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 14 }}>
                    {t('duration', { minutes: lesson.minutes })}
                  </Text>
                </Pressable>
              ))}
            </Panel>
          </View>
        )
      })}
    </View>
  )
}
