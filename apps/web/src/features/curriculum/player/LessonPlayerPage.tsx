import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../../components/QueryState'
import { WorkshopIcon } from '../../../components/WorkshopIcon'
import { monoFontFamily } from '../../../theme'
import { LessonStepContent } from '../LessonSteps'
import { useLessonExercise } from '../LessonExercise'
import { useCourseQuery, useLessonQuery } from '../curriculumQueries'
import { bookmarkedStep, useBookmark, type LessonRef } from '../ReadingBookmark'
import { SketchDiagram } from '../SketchDiagram'
import { lessonPath, type PlayerState } from '../lessonPath'
import {
  locateLesson,
  type Lesson,
  type LessonPlace,
} from '../lessonNavigation'
import { PlayerActions, playerButtonSx } from './PlayerActions'
import { PlayerFinish } from './PlayerFinish'
import { PlayerQuiz } from './PlayerQuiz'
import { slideIn, useReducedMotion } from './motion'
import { useBookmarkSaver } from './useBookmarkSaver'

/** Step illustrated by the dimensioned drawing, for the lessons that have one. */
const diagramSteps: Record<string, number> = {
  'freecad/discovery/first-sketch': 3,
}

/**
 * Step-by-step player of a lesson, at `…/lessons/:lessonSlug/play`. It
 * opens at the reading bookmark, or at the first step when the navigation
 * asks for it, and keeps the bookmark up to date.
 */
export function LessonPlayerPage({ userId }: { userId: string }) {
  const { courseSlug = '', moduleSlug = '', lessonSlug = '' } = useParams()
  const { t } = useTranslation('curriculum')
  const fromStart = useFromStart()
  const lessonRef = { userId, courseSlug, moduleSlug, lessonSlug }
  // A language change swaps the text without leaving the current step.
  const lesson = useLessonQuery(lessonRef, { keepPrevious: true })
  const course = useCourseQuery(courseSlug)
  const bookmark = useBookmark(lessonRef)
  const failed = lesson.error ? lesson : bookmark
  return (
    <Box component="main" sx={{ maxWidth: 760, mx: 'auto', py: 2 }}>
      <QueryState
        loading={lesson.isPending || bookmark.isPending}
        loadingText={t('loading')}
        error={failed.error}
        fetching={failed.isFetching}
        retry={() => void failed.refetch()}
      />
      {lesson.data && bookmark.data && (
        <LessonPlayer
          key={`${userId}/${courseSlug}/${moduleSlug}/${lessonSlug}`}
          lessonRef={lessonRef}
          lesson={lesson.data}
          place={
            course.data
              ? locateLesson(course.data, moduleSlug, lessonSlug)
              : null
          }
          storedStep={bookmark.data.step}
          fromStart={fromStart}
        />
      )}
    </Box>
  )
}

/**
 * Whether the navigation asked to start from the first step. The request is
 * read once then removed from the history entry, so that reloading or coming
 * back to the player during a review resumes at the bookmark.
 */
function useFromStart() {
  const { pathname, search, hash, state } = useLocation()
  const navigate = useNavigate()
  const asked = (state as PlayerState | null)?.fromStart === true
  const [fromStart] = useState(asked)
  useEffect(() => {
    if (asked)
      void navigate({ pathname, search, hash }, { replace: true, state: null })
  }, [asked, navigate, pathname, search, hash])
  return fromStart
}

function LessonPlayer({
  lessonRef,
  lesson,
  place,
  storedStep,
  fromStart,
}: {
  lessonRef: LessonRef
  lesson: Lesson
  place: LessonPlace | null
  storedStep: number | null
  fromStart: boolean
}) {
  const { t } = useTranslation('curriculum')
  const count = lesson.steps.length
  const quiz = count + 1
  const end = count + 2
  const [screen, setScreen] = useState(() => ({
    position: fromStart ? 1 : (bookmarkedStep(storedStep, count) ?? 1),
    direction: 1,
  }))
  const exercise = useLessonExercise(lessonRef)
  // Without a published exercise, the last step leads to the end screen.
  const position =
    screen.position === quiz &&
    exercise.exercise.isSuccess &&
    !exercise.exercise.data
      ? end
      : screen.position
  const heading = useRef<HTMLHeadingElement>(null)
  const reducedMotion = useReducedMotion()
  const saver = useBookmarkSaver(lessonRef, storedStep)
  const { schedule, flush } = saver
  const { courseSlug, moduleSlug, lessonSlug } = lessonRef
  const fullLesson = lessonPath(courseSlug, moduleSlug, lessonSlug)
  const diagramStep = diagramSteps[`${courseSlug}/${moduleSlug}/${lessonSlug}`]
  const go = useCallback(
    (to: number) =>
      setScreen((current) => ({
        position: to,
        direction: to > current.position ? 1 : -1,
      })),
    [],
  )
  // Each screen change saves the step reached and moves the focus to the
  // new heading, which screen readers announce.
  useEffect(() => {
    if (position <= count) schedule(position)
    else flush()
    heading.current?.focus()
  }, [position, count, schedule, flush])

  const step = position <= count ? lesson.steps[position - 1] : undefined
  return (
    <Stack
      spacing={5}
      data-motion={reducedMotion ? 'reduced' : 'full'}
      // Clips the entering step without breaking the sticky actions.
      sx={{ minHeight: 'calc(100dvh - 12rem)', overflowX: 'clip' }}
    >
      <Stack spacing={3}>
        <Stack
          direction="row"
          spacing={3}
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            rowGap: 2,
          }}
        >
          <Button
            component={Link}
            to={fullLesson}
            startIcon={<WorkshopIcon icon="close" />}
            sx={{ minHeight: designTokens.touchSize, ml: -2 }}
          >
            {t('playerFullLesson')}
          </Button>
          {position < end && (
            <Typography
              id="player-progress"
              sx={{
                fontFamily: monoFontFamily,
                fontWeight: 600,
                fontSize: '0.875rem',
                color: 'text.secondary',
              }}
            >
              {position <= count
                ? t('playerProgress', { step: position, count })
                : t('playerQuizProgress')}
            </Typography>
          )}
        </Stack>
        {position < end && (
          <LinearProgress
            variant="determinate"
            value={Math.round(Math.min(position / count, 1) * 100)}
            aria-labelledby="player-progress"
            sx={{
              height: 12,
              borderRadius: 999,
              bgcolor: 'action.hover',
              '& .MuiLinearProgress-bar': { borderRadius: 999 },
            }}
          />
        )}
        <Typography
          component="h1"
          variant="overline"
          lang={lesson.locale}
          sx={{ color: 'primary.main', lineHeight: 1.6 }}
        >
          {lesson.title}
        </Typography>
      </Stack>
      <Box
        key={position}
        style={
          {
            '--slide-from': `${screen.direction * 32}px`,
          } as CSSProperties
        }
        sx={{
          flex: 1,
          animation: reducedMotion ? 'none' : `${slideIn} 240ms ease-out`,
        }}
      >
        {step ? (
          <Stack spacing={4}>
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 4, sm: 6 },
                borderRadius: `${designTokens.radius.card}px`,
              }}
            >
              <LessonStepContent
                step={step}
                number={position}
                locale={lesson.locale}
                highlighted
                headingLevel="h2"
                headingRef={heading}
              />
            </Paper>
            {position === diagramStep && <SketchDiagram />}
          </Stack>
        ) : position === quiz ? (
          <PlayerQuiz
            exercise={exercise}
            headingRef={heading}
            reducedMotion={reducedMotion}
            onBack={() => go(count)}
            onDone={() => go(end)}
          />
        ) : (
          <PlayerFinish
            lessonRef={lessonRef}
            lesson={lesson}
            next={place?.next ?? null}
            headingRef={heading}
            reducedMotion={reducedMotion}
          />
        )}
      </Box>
      {saver.failed && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" onClick={saver.retry}>
              {t('playerRetry')}
            </Button>
          }
        >
          {t('playerSaveFailed')}
        </Alert>
      )}
      {step && (
        <PlayerActions>
          {position > 1 && (
            <Button
              variant="outlined"
              onClick={() => go(position - 1)}
              startIcon={<WorkshopIcon icon="previous" />}
              sx={playerButtonSx}
            >
              {t('playerBack')}
            </Button>
          )}
          <Button
            variant="contained"
            onClick={() => go(position + 1)}
            endIcon={<WorkshopIcon icon="next" />}
            sx={{ ...playerButtonSx, flex: 1 }}
          >
            {t('playerContinue')}
          </Button>
        </PlayerActions>
      )}
    </Stack>
  )
}
