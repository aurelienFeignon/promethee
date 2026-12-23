import {
  Alert,
  Box,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { courseArt, featuredCourse } from './coursePresentation'
import practicePlate from '../../assets/plate-40x25x5.stl?url'
import { SketchDiagram } from './SketchDiagram'
import { LessonExercise } from './LessonExercise'
import { ReadingBookmark, useBookmark } from './ReadingBookmark'
import { LessonCompletion, useCompletionStatus } from './LessonCompletion'
import { LessonRealization } from './LessonRealization'
import { LessonHero } from './LessonHero'
import { LessonSteps } from './LessonSteps'
import { IconTile, LessonSectionTitle } from './LessonSectionTitle'
import { locateLesson, type LessonLink } from './lessonNavigation'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { lessonPath } from './lessonPath'
import { CourseCard } from './CourseCard'
import { CourseAudience } from './CourseAudience'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { monoFontFamily } from '../../theme'

function useCurriculum() {
  const { t, i18n } = useTranslation('curriculum')
  const language = resolveLocale(i18n.resolvedLanguage)
  return {
    t,
    language,
    client: createApiClient({ getLanguage: () => language }),
  }
}

function FallbackNotice({ visible }: { visible: boolean }) {
  const { t } = useTranslation('curriculum')
  return visible && <Alert severity="info">{t('frenchFallback')}</Alert>
}

export function CatalogPage({
  learnerAge = null,
}: {
  /** Age of the signed-in learner, to mark the courses suited to it. */
  learnerAge?: number | null
}) {
  const { t, language, client } = useCurriculum()
  const query = useQuery({
    queryKey: ['catalog', language],
    queryFn: ({ signal }) => client.getCatalog(signal),
    retry: false,
  })
  const featured = featuredCourse(query.data)
  return (
    <Stack component="main" spacing={5} sx={{ py: 2 }}>
      <PageHeading title={t('catalog')} />
      <QueryState
        loading={query.isPending}
        loadingText={t('loading')}
        error={query.error}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
      />
      {query.data?.length === 0 && (
        <SurfacePanel>
          <Typography>{t('empty')}</Typography>
        </SurfacePanel>
      )}
      {featured && (
        <CourseCard
          course={featured}
          language={language}
          learnerAge={learnerAge}
          featured
        />
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 4,
          gridTemplateColumns: {
            sm: 'repeat(auto-fit, minmax(min(100%, 19rem), 1fr))',
          },
        }}
      >
        {query.data
          ?.filter(({ slug }) => slug !== featured?.slug)
          .map((course) => (
            <CourseCard
              key={course.slug}
              course={course}
              language={language}
              learnerAge={learnerAge}
            />
          ))}
      </Box>
    </Stack>
  )
}

export function CoursePage() {
  const { courseSlug = '' } = useParams()
  const { t, language, client } = useCurriculum()
  const query = useQuery({
    queryKey: ['course', courseSlug, language],
    queryFn: ({ signal }) => client.getCourse(courseSlug, signal),
    retry: false,
  })
  const course = query.data
  const art = courseArt.get(courseSlug)
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <Button component={Link} to="/paths" sx={{ alignSelf: 'flex-start' }}>
        {t('backToCatalog')}
      </Button>
      <QueryState
        loading={query.isPending}
        loadingText={t('loading')}
        error={query.error}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
      />
      {course && (
        <>
          <Box
            component="section"
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                md: art ? 'minmax(0, 3fr) minmax(200px, 2fr)' : '1fr',
              },
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              borderRadius: `${designTokens.radius.card}px`,
              overflow: 'hidden',
            }}
          >
            <Stack
              spacing={2}
              sx={{ p: { xs: 5, md: 7 }, justifyContent: 'center' }}
            >
              <Typography variant="overline" color="primary.main">
                {t('catalog')}
              </Typography>
              <PageHeading
                title={course.title}
                summary={course.summary}
                language={course.locale}
              />
              <CourseAudience audience={course.audience} />
            </Stack>
            {art && (
              <Box
                component="img"
                src={art}
                alt=""
                width={512}
                height={279}
                sx={{
                  display: 'block',
                  width: '100%',
                  height: '100%',
                  maxHeight: { xs: 210, md: 'none' },
                  objectFit: 'cover',
                }}
              />
            )}
          </Box>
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
          {course.modules.map((module) => (
            <SurfacePanel key={module.slug} labelId={`module-${module.slug}`}>
              <Typography
                id={`module-${module.slug}`}
                component="h2"
                variant="h5"
                lang={module.locale}
              >
                {module.title}
              </Typography>
              <List disablePadding sx={{ mt: 2 }}>
                {module.lessons.map((lesson) => (
                  <ListItem key={lesson.slug} disablePadding>
                    <ListItemButton
                      component={Link}
                      to={lessonPath(course.slug, module.slug, lesson.slug)}
                      divider
                      sx={{
                        borderRadius: 1,
                        minHeight: designTokens.touchSize,
                      }}
                    >
                      <ListItemText
                        primary={
                          <span lang={lesson.locale}>{lesson.title}</span>
                        }
                        secondary={t('duration', { minutes: lesson.minutes })}
                      />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            </SurfacePanel>
          ))}
        </>
      )}
    </Stack>
  )
}

export function LessonPage({ userId }: { userId: string }) {
  const { courseSlug = '', moduleSlug = '', lessonSlug = '' } = useParams()
  const { t, language, client } = useCurriculum()
  const query = useQuery({
    queryKey: ['lesson', courseSlug, moduleSlug, lessonSlug, language],
    queryFn: ({ signal }) =>
      client.getLesson(courseSlug, moduleSlug, lessonSlug, signal),
    retry: false,
  })
  // The course only places the lesson; the page stays usable without it.
  const courseQuery = useQuery({
    queryKey: ['course', courseSlug, language],
    queryFn: ({ signal }) => client.getCourse(courseSlug, signal),
    retry: false,
  })
  const ref = { userId, courseSlug, moduleSlug, lessonSlug }
  const bookmark = useBookmark(ref)
  const completion = useCompletionStatus(ref)
  const lesson = query.data
  const course = courseQuery.data
  const place = course ? locateLesson(course, moduleSlug, lessonSlug) : null
  const saved = bookmark.data?.step
  const bookmarkedStep =
    lesson && saved && saved <= lesson.steps.length ? saved : undefined
  const stepCount = lesson?.steps.length ?? 0
  // Every step before the furthest one reached is done; all once finished.
  const doneSteps = completion.data?.completedAt
    ? stepCount
    : Math.min((bookmark.data?.furthestStep ?? 1) - 1, stepCount)
  const firstFreeCADLesson =
    courseSlug === 'freecad' &&
    moduleSlug === 'discovery' &&
    lessonSlug === 'first-sketch'
  const key = `${userId}/${courseSlug}/${moduleSlug}/${lessonSlug}`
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
              to={lessonPath(courseSlug, moduleSlug, lessonSlug) + '/play'}
              step={bookmarkedStep}
              count={stepCount}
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
                    <LessonSectionTitle
                      id="first-freecad"
                      icon="flag"
                      tone="secondary"
                    >
                      {t('beginnerTitle')}
                    </LessonSectionTitle>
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
                bookmarkedStep={bookmarkedStep}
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

/** Opens the step-by-step player, at the bookmarked step when there is one. */
function PlayerEntry({
  to,
  step,
  count,
}: {
  to: string
  step: number | undefined
  count: number
}) {
  const { t } = useTranslation('curriculum')
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={3}
      sx={{ alignItems: { sm: 'center' } }}
    >
      <Button
        component={Link}
        to={to}
        variant="contained"
        size="large"
        startIcon={<WorkshopIcon icon="play" />}
        sx={{
          minHeight: designTokens.touchSize + 8,
          px: 6,
          borderRadius: `${designTokens.radius.card}px`,
          fontSize: '1.0625rem',
        }}
      >
        {step ? t('playerResume', { step, count }) : t('playerStart')}
      </Button>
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
        <LessonSectionTitle id="practice-plate" icon="download" tone="info">
          {t('practicePlate')}
        </LessonSectionTitle>
        <Typography color="text.secondary">{t('practicePlateHelp')}</Typography>
        <Stack
          direction="row"
          spacing={3}
          sx={{
            alignItems: 'center',
            flexWrap: 'wrap',
            rowGap: 2,
            p: 3,
            borderRadius: `${designTokens.radius.base * 1.5}px`,
            bgcolor: 'action.hover',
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
            sx={{ minHeight: designTokens.touchSize }}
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
        minHeight: designTokens.touchSize + 8,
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
