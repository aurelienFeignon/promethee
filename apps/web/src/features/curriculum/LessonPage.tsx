import { Box, Button, Stack, Typography } from '@mui/material'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import practicePlate from '../../assets/plate-40x25x5.stl?url'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { monoFontFamily, raisedSx } from '../../theme'
import { useCourseQuery, useLessonQuery } from './curriculumQueries'
import { FallbackNotice } from './FallbackNotice'
import { SketchDiagram } from './SketchDiagram'
import { LessonExercise } from './LessonExercise'
import { LessonQuiz } from './LessonQuiz'
import { bookmarkedStep, ReadingBookmark, useBookmark } from './ReadingBookmark'
import { LessonCompletion, useCompletionStatus } from './LessonCompletion'
import { LessonRealization } from './LessonRealization'
import { LessonHero } from './LessonHero'
import { LessonSteps } from './LessonSteps'
import { IconTile, SectionTitle } from '../../components/SectionTitle'
import { locateLesson, type LessonLink } from './lessonNavigation'
import { lessonPlayPath, type PlayerState } from './lessonPath'
import { playerButtonSx } from './player/PlayerActions'
import { useDeclareSubject } from '../assistant/AssistantSubject'

export function LessonPage({ userId }: { userId: string }) {
  const { courseSlug = '', moduleSlug = '', lessonSlug = '' } = useParams()
  const { t, i18n } = useTranslation('curriculum')
  const language = resolveLocale(i18n.resolvedLanguage)
  const ref = { userId, courseSlug, moduleSlug, lessonSlug }
  const query = useLessonQuery(ref)
  // The course only places the lesson; the page stays usable without it.
  const courseQuery = useCourseQuery(courseSlug)
  const bookmark = useBookmark(ref)
  const completion = useCompletionStatus(ref)
  const lesson = query.data
  const course = courseQuery.data
  const place = course ? locateLesson(course, moduleSlug, lessonSlug) : null
  const stepCount = lesson?.steps.length ?? 0
  const resumeStep = bookmarkedStep(bookmark.data?.step, stepCount)
  const completed = Boolean(completion.data?.completedAt)
  // Every step before the furthest one reached is done; all once finished.
  const doneSteps = completed
    ? stepCount
    : Math.min((bookmark.data?.furthestStep ?? 1) - 1, stepCount)
  const firstFreeCADLesson =
    courseSlug === 'freecad' &&
    moduleSlug === 'discovery' &&
    lessonSlug === 'first-sketch'
  const key = `${userId}/${courseSlug}/${moduleSlug}/${lessonSlug}`
  // The assistant opened here is about this lesson (ADR 0006, T4).
  useDeclareSubject(
    lesson
      ? {
          context: { kind: 'lesson', courseSlug, moduleSlug, lessonSlug },
          label: lesson.title,
        }
      : null,
  )
  return (
    <Stack
      component="main"
      spacing={4}
      // The lesson grid adapts to the width left by the workshop navigation.
      sx={{ py: 2, containerType: 'inline-size' }}
    >
      <QueryState
        loading={query.isPending}
        loadingText={t('loading')}
        error={query.error}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
      />
      {lesson && (
        <>
          <LessonHero lesson={lesson} course={course} place={place}>
            <FallbackNotice visible={lesson.locale !== language} />
            <PlayerEntry
              to={lessonPlayPath(courseSlug, moduleSlug, lessonSlug)}
              step={resumeStep}
              count={stepCount}
              completed={completed}
            />
          </LessonHero>
          <Box
            sx={{
              display: 'grid',
              gap: 4,
              alignItems: 'start',
              // Reading and learner panels side by side once the main column
              // is wide enough, as on the Stitch desktop lesson.
              '@container (min-width: 56rem)': {
                gridTemplateColumns: 'minmax(0, 3fr) minmax(18rem, 2fr)',
              },
            }}
          >
            <Stack spacing={4} sx={{ minWidth: 0 }}>
              {firstFreeCADLesson && (
                <SurfacePanel labelId="first-freecad">
                  <Stack spacing={3}>
                    <SectionTitle
                      id="first-freecad"
                      icon="flag"
                      tone="secondary"
                    >
                      {t('beginnerTitle')}
                    </SectionTitle>
                    <Typography color="text.secondary">
                      {t('beginnerIntro')}
                    </Typography>
                  </Stack>
                </SurfacePanel>
              )}
              {courseSlug === '3d-printing' && <PracticePlate />}
              {firstFreeCADLesson && <SketchDiagram />}
              <LessonSteps
                steps={lesson.steps}
                locale={lesson.locale}
                bookmarkedStep={resumeStep}
                doneSteps={doneSteps}
              />
              {firstFreeCADLesson && <BeginnerHints />}
              <LessonExercise
                key={key}
                userId={userId}
                courseSlug={courseSlug}
                moduleSlug={moduleSlug}
                lessonSlug={lessonSlug}
              />
              <LessonQuiz key={`quiz/${key}`} {...ref} completed={completed} />
            </Stack>
            <Stack spacing={4} sx={{ minWidth: 0 }}>
              <ReadingBookmark
                key={key}
                {...ref}
                stepTitles={lesson.steps.map(({ title }) => title)}
                contentLanguage={lesson.locale}
              />
              <LessonRealization key={`realization/${key}`} {...ref} />
              <LessonCompletion key={`completion/${key}`} {...ref} />
            </Stack>
          </Box>
          {place && (place.previous || place.next) && (
            <LessonNeighbours previous={place.previous} next={place.next} />
          )}
        </>
      )}
    </Stack>
  )
}

/**
 * Opens the step-by-step player, at the bookmarked step when there is one.
 * A completed lesson is reviewed from its first step, unless a review was
 * left between the first and the last step: it is resumed, and starting over
 * becomes the second choice.
 */
function PlayerEntry({
  to,
  step,
  count,
  completed,
}: {
  to: string
  step: number | undefined
  count: number
  completed: boolean
}) {
  const { t } = useTranslation('curriculum')
  const resume = step && (!completed || (step > 1 && step < count))
  const fromStart = { fromStart: true } satisfies PlayerState
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={3}
      useFlexGap
      sx={{ alignItems: { sm: 'center' }, flexWrap: 'wrap' }}
    >
      <Button
        component={Link}
        to={to}
        state={completed && !resume ? fromStart : null}
        variant="contained"
        size="large"
        startIcon={<WorkshopIcon icon="play" />}
        sx={{ ...playerButtonSx, px: 6 }}
      >
        {resume
          ? t('playerResume', { step, count })
          : completed
            ? t('playerReview')
            : t('playerStart')}
      </Button>
      {completed && resume && (
        <Button
          component={Link}
          to={to}
          state={fromStart}
          variant="outlined"
          size="large"
          sx={{ ...playerButtonSx, px: 6 }}
        >
          {t('playerReviewFromStart')}
        </Button>
      )}
      <Typography variant="body2" color="text.secondary">
        {t('playerIntro')}
      </Typography>
    </Stack>
  )
}

/** Downloadable practice file, shown as a file row like the Stitch lesson. */
function PracticePlate() {
  const { t } = useTranslation('curriculum')
  return (
    <SurfacePanel labelId="practice-plate">
      <Stack spacing={3}>
        <SectionTitle id="practice-plate" icon="download" tone="info">
          {t('practicePlate')}
        </SectionTitle>
        <Typography color="text.secondary">{t('practicePlateHelp')}</Typography>
        <Stack
          direction="row"
          spacing={3}
          sx={{
            alignItems: 'center',
            flexWrap: 'wrap',
            rowGap: 2,
            ...raisedSx,
            p: 3,
          }}
        >
          <IconTile icon="library" tone="info" />
          <Stack sx={{ flex: '1 1 10rem', minWidth: 0 }}>
            <Typography
              sx={{
                fontFamily: monoFontFamily,
                fontWeight: 600,
                overflowWrap: 'anywhere',
              }}
            >
              plaque-40x25x5.stl
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('practicePlateMeta')}
            </Typography>
          </Stack>
          <Button
            href={practicePlate}
            download="plaque-40x25x5.stl"
            variant="outlined"
            startIcon={<WorkshopIcon icon="download" />}
          >
            {t('downloadPlate')}
          </Button>
        </Stack>
      </Stack>
    </SurfacePanel>
  )
}

/** Collapsible help for the first FreeCAD lesson, « Indices » in Stitch. */
function BeginnerHints() {
  const { t } = useTranslation('curriculum')
  return (
    <SurfacePanel>
      <Box
        component="details"
        sx={{
          '& > summary': { listStyle: 'none' },
          '& > summary::-webkit-details-marker': { display: 'none' },
          '&[open] .hint-chevron': { transform: 'rotate(180deg)' },
        }}
      >
        <Stack
          component="summary"
          direction="row"
          spacing={3}
          sx={{
            alignItems: 'center',
            minHeight: designTokens.touchSize,
            cursor: 'pointer',
            borderRadius: 1,
          }}
        >
          <IconTile icon="hint" tone="secondary" />
          <Typography
            component="span"
            variant="h6"
            sx={{ flex: 1, minWidth: 0 }}
          >
            {t('beginnerHelp')}
          </Typography>
          <Box
            className="hint-chevron"
            aria-hidden="true"
            sx={{
              display: 'grid',
              color: 'text.secondary',
              transition: 'transform 150ms',
            }}
          >
            <WorkshopIcon icon="chevronDown" />
          </Box>
        </Stack>
        <Stack spacing={2} sx={{ pt: 3 }}>
          <Typography color="text.secondary">
            {t('beginnerNoSketch')}
          </Typography>
          <Typography color="text.secondary">
            {t('beginnerWrongSelection')}
          </Typography>
          <Typography color="text.secondary">
            {t('beginnerRedundant')}
          </Typography>
        </Stack>
      </Box>
    </SurfacePanel>
  )
}

/** Previous and next lessons of the course, in reading order. */
function LessonNeighbours({
  previous,
  next,
}: {
  previous: LessonLink | null
  next: LessonLink | null
}) {
  const { t } = useTranslation('curriculum')
  const link = (target: LessonLink, label: string, forward: boolean) => (
    <Button
      component={Link}
      to={target.path}
      variant="outlined"
      startIcon={forward ? undefined : <WorkshopIcon icon="previous" />}
      endIcon={forward ? <WorkshopIcon icon="next" /> : undefined}
      sx={{
        gridColumn: { sm: forward ? 2 : 1 },
        justifyContent: forward ? 'flex-end' : 'flex-start',
        minHeight: playerButtonSx.minHeight,
        px: 4,
        textAlign: forward ? 'right' : 'left',
      }}
    >
      <Stack component="span" sx={{ minWidth: 0 }}>
        <Box component="span">{label}</Box>
        <Typography
          component="span"
          variant="body2"
          color="text.secondary"
          lang={target.locale}
          sx={{ overflowWrap: 'anywhere' }}
        >
          {target.title}
        </Typography>
      </Stack>
    </Button>
  )
  return (
    <Box
      component="nav"
      aria-label={t('lessonNavigation')}
      sx={{
        display: 'grid',
        gap: 3,
        gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' },
      }}
    >
      {previous && link(previous, t('previousLesson'), false)}
      {next && link(next, t('nextLesson'), true)}
    </Box>
  )
}
