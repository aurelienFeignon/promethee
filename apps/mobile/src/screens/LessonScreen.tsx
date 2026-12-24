import { useRef } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { resolveLocale } from '@promethee/i18n'
import {
  Body,
  Button,
  MetaLabel,
  Panel,
  QueryState,
  RequestError,
  Wrap,
  useScrollToView,
  type ViewRef,
} from '../components/ui'
import {
  BeginnerHelp,
  BeginnerIntro,
  SketchDiagram,
} from '../learning/FirstSketch'
import { LessonExercise } from '../learning/LessonExercise'
import { LessonCompletion, LessonRealization } from '../learning/LessonRecords'
import { LessonSteps, ReadingBookmark } from '../learning/LessonSteps'
import { FallbackNotice } from '../learning/parts'
import {
  bookmarkedStep,
  doneSteps,
  isFirstFreeCADLesson,
  locateLesson,
  tickStep,
} from '../learning/presentation'
import type { LessonLink, LessonPlace } from '../learning/presentation'
import {
  useBookmark,
  useCompleteLesson,
  useCompletion,
  useCourse,
  useLesson,
  useSaveBookmark,
} from '../learning/queries'
import type { Learner } from '../learning/queries'
import type { LessonSlugs, Navigate } from '../navigation'
import { monoFont, space, touchSize, usePalette } from '../theme'

/**
 * A lesson as on the site's lesson page: objective, steps to tick, diagram
 * and help when the lesson has them, reading bookmark, exercise,
 * realization, completion and the neighbouring lessons.
 */
export function LessonScreen({
  learner,
  slugs,
  navigate,
}: {
  learner: Learner
  slugs: LessonSlugs
  navigate: Navigate
}) {
  const { t, i18n } = useTranslation('curriculum')
  const lessonRef = { ...learner, ...slugs }
  const query = useLesson(lessonRef)
  // The course only places the lesson; the screen stays usable without it.
  const course = useCourse(learner, slugs.courseSlug)
  const bookmark = useBookmark(lessonRef)
  const status = useCompletion(lessonRef)
  const complete = useCompleteLesson(lessonRef)
  const tick = useSaveBookmark(lessonRef)
  const move = useSaveBookmark(lessonRef)
  const steps = useRef(new Map<number, ViewRef>())
  const scrollTo = useScrollToView()
  const lesson = query.data
  const place = course.data
    ? locateLesson(course.data, slugs.moduleSlug, slugs.lessonSlug)
    : null
  const count = lesson?.steps.length ?? 0
  const current = bookmarkedStep(bookmark.data?.step, count)
  const completed = Boolean(status.data?.completedAt)
  const firstSketch = isFirstFreeCADLesson(slugs)
  const onTick = (step: number) => {
    const action = tickStep(step, count)
    if ('bookmark' in action) tick.mutate(action.bookmark)
    // A completed lesson is not completed again: the answer would carry
    // the first completion date and list old badges as just unlocked.
    else if (!completed) complete.mutate()
  }
  return (
    <>
      <QueryState query={query} loadingText={t('loading')} />
      {lesson && (
        <>
          <LessonHero
            title={lesson.title}
            summary={lesson.summary}
            minutes={lesson.minutes}
            stepCount={count}
            courseTitle={course.data?.title}
            place={place}
            onCourse={() =>
              navigate({ name: 'course', courseSlug: slugs.courseSlug })
            }
          />
          <FallbackNotice
            visible={lesson.locale !== resolveLocale(i18n.resolvedLanguage)}
          />
          {firstSketch && <BeginnerIntro />}
          {firstSketch && <SketchDiagram />}
          <QueryState query={bookmark} loadingText={t('loadingCompletion')} />
          {tick.isError && <RequestError error={tick.error} />}
          <LessonSteps
            steps={lesson.steps}
            bookmarked={current}
            done={doneSteps(bookmark.data?.furthestStep, count, completed)}
            pending={
              tick.isPending ||
              move.isPending ||
              complete.isPending ||
              !bookmark.isSuccess ||
              !status.isSuccess
            }
            onTick={onTick}
            stepRef={(step, view) => {
              if (view) steps.current.set(step, view)
              else steps.current.delete(step)
            }}
          />
          {firstSketch && <BeginnerHelp />}
          {bookmark.isSuccess && (
            <ReadingBookmark
              titles={lesson.steps.map(({ title }) => title)}
              current={current}
              save={move}
              busy={tick.isPending || complete.isPending}
              onResume={(step) => scrollTo(steps.current.get(step) ?? null)}
            />
          )}
          <LessonExercise lesson={lessonRef} />
          <LessonRealization lesson={lessonRef} />
          <LessonCompletion
            lesson={lessonRef}
            status={status}
            complete={complete}
          />
          {place && (place.previous || place.next) && (
            <LessonNeighbours place={place} navigate={navigate} />
          )}
        </>
      )}
    </>
  )
}

/** Breadcrumb, title, objective and the duration and step count labels. */
function LessonHero({
  title,
  summary,
  minutes,
  stepCount,
  courseTitle,
  place,
  onCourse,
}: {
  title: string
  summary: string
  minutes: number
  stepCount: number
  courseTitle: string | undefined
  place: LessonPlace | null
  onCourse: () => void
}) {
  const { t } = useTranslation('curriculum')
  const palette = usePalette()
  const crumb = { fontFamily: monoFont, fontSize: 13 } as const
  return (
    <Panel>
      <View
        accessibilityLabel={t('breadcrumb')}
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <Pressable
          accessibilityRole="link"
          onPress={onCourse}
          style={{ minHeight: touchSize, justifyContent: 'center' }}
        >
          <Text style={[crumb, { color: palette.info, fontWeight: '600' }]}>
            {courseTitle ?? t('backToCourse')}
          </Text>
        </Pressable>
        {place && (
          <Text style={[crumb, { color: palette.muted }]}>
            {' › '}
            {place.moduleTitle}
            {' › '}
            <Text style={{ color: palette.primary, fontWeight: '600' }}>
              {t('lessonPosition', {
                position: place.position,
                count: place.count,
              })}
            </Text>
          </Text>
        )}
      </View>
      <Text
        accessibilityRole="header"
        style={{ color: palette.text, fontSize: 24, fontWeight: '800' }}
      >
        {title}
      </Text>
      <Body muted>{summary}</Body>
      <Wrap>
        <MetaLabel>{t('duration', { minutes })}</MetaLabel>
        <MetaLabel tone="secondary">
          {t('stepCount', { count: stepCount })}
        </MetaLabel>
      </Wrap>
    </Panel>
  )
}

/** Previous and next lessons of the course, in reading order. */
function LessonNeighbours({
  place,
  navigate,
}: {
  place: LessonPlace
  navigate: Navigate
}) {
  const { t } = useTranslation('curriculum')
  const link = (target: LessonLink, label: string) => (
    <Button
      variant="outlined"
      label={`${label} · ${target.title}`}
      onPress={() =>
        navigate({
          name: 'lesson',
          courseSlug: target.courseSlug,
          moduleSlug: target.moduleSlug,
          lessonSlug: target.lessonSlug,
        })
      }
    />
  )
  return (
    <View accessibilityLabel={t('lessonNavigation')} style={{ gap: space(3) }}>
      {place.previous && link(place.previous, t('previousLesson'))}
      {place.next && link(place.next, t('nextLesson'))}
    </View>
  )
}
