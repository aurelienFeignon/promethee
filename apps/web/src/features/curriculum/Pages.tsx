import {
  Alert,
  Box,
  Button,
  Chip,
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
import { ReadingBookmark } from './ReadingBookmark'
import { LessonCompletion } from './LessonCompletion'
import { LessonRealization } from './LessonRealization'
import { lessonPath } from './lessonPath'
import { CourseCard } from './CourseCard'
import { CourseAudience } from './CourseAudience'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'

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
  const lesson = query.data
  const firstFreeCADLesson =
    courseSlug === 'freecad' &&
    moduleSlug === 'discovery' &&
    lessonSlug === 'first-sketch'
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <Button
        component={Link}
        to={`/paths/${courseSlug}`}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('backToCourse')}
      </Button>
      <QueryState
        loading={query.isPending}
        loadingText={t('loading')}
        error={query.error}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
      />
      {lesson && (
        <>
          <PageHeading
            title={lesson.title}
            summary={lesson.summary}
            language={lesson.locale}
          />
          <FallbackNotice visible={lesson.locale !== language} />
          <Chip
            label={t('duration', { minutes: lesson.minutes })}
            sx={{ alignSelf: 'flex-start' }}
          />
          {firstFreeCADLesson && (
            <SurfacePanel labelId="first-freecad">
              <Stack spacing={2}>
                <Typography id="first-freecad" component="h2" variant="h5">
                  {t('beginnerTitle')}
                </Typography>
                <Typography>{t('beginnerIntro')}</Typography>
              </Stack>
            </SurfacePanel>
          )}
          {courseSlug === '3d-printing' && (
            <SurfacePanel labelId="practice-plate">
              <Stack spacing={2}>
                <Typography component="h2" variant="h5" id="practice-plate">
                  {t('practicePlate')}
                </Typography>
                <Typography>{t('practicePlateHelp')}</Typography>
                <Button
                  href={practicePlate}
                  download="plaque-40x25x5.stl"
                  variant="outlined"
                  sx={{ alignSelf: 'flex-start' }}
                >
                  {t('downloadPlate')}
                </Button>
              </Stack>
            </SurfacePanel>
          )}
          <Box
            sx={{
              display: 'grid',
              gap: 4,
              alignItems: 'start',
              gridTemplateColumns: { xl: 'minmax(0, 2fr) minmax(0, 1fr)' },
            }}
          >
            <Stack spacing={4}>
              {firstFreeCADLesson && <SketchDiagram />}
              <SurfacePanel labelId="lesson-steps">
                <Typography id="lesson-steps" component="h2" variant="h5">
                  {t('steps')}
                </Typography>
                <Box
                  component="ol"
                  lang={lesson.locale}
                  sx={{
                    ps: 6,
                    mb: 0,
                    '& li': { mb: 4 },
                    '& li:last-child': { mb: 0 },
                  }}
                >
                  {lesson.steps.map((step, index) => (
                    <li
                      key={index}
                      id={`lesson-step-${index + 1}`}
                      tabIndex={-1}
                    >
                      <Typography component="h3" variant="h6">
                        {step.title}
                      </Typography>
                      <Stack spacing={2} sx={{ mt: 2 }}>
                        {step.instruction
                          .split('\n\n')
                          .map((paragraph, index) => (
                            <Typography key={index} color="text.secondary">
                              {paragraph}
                            </Typography>
                          ))}
                      </Stack>
                    </li>
                  ))}
                </Box>
              </SurfacePanel>
              {firstFreeCADLesson && (
                <SurfacePanel>
                  <Box component="details">
                    <Typography
                      component="summary"
                      sx={{
                        cursor: 'pointer',
                        color: 'primary.main',
                        fontWeight: 700,
                        py: 1,
                      }}
                    >
                      {t('beginnerHelp')}
                    </Typography>
                    <Stack spacing={2} sx={{ pt: 2 }}>
                      <Typography>{t('beginnerNoSketch')}</Typography>
                      <Typography>{t('beginnerWrongSelection')}</Typography>
                      <Typography>{t('beginnerRedundant')}</Typography>
                    </Stack>
                  </Box>
                </SurfacePanel>
              )}
              <LessonExercise
                key={`${userId}/${courseSlug}/${moduleSlug}/${lessonSlug}`}
                userId={userId}
                courseSlug={courseSlug}
                moduleSlug={moduleSlug}
                lessonSlug={lessonSlug}
              />
            </Stack>
            <Stack spacing={4}>
              <ReadingBookmark
                key={`${userId}/${courseSlug}/${moduleSlug}/${lessonSlug}`}
                userId={userId}
                courseSlug={courseSlug}
                moduleSlug={moduleSlug}
                lessonSlug={lessonSlug}
                stepTitles={lesson.steps.map(({ title }) => title)}
                contentLanguage={lesson.locale}
              />
              <LessonCompletion
                key={`completion/${userId}/${courseSlug}/${moduleSlug}/${lessonSlug}`}
                userId={userId}
                courseSlug={courseSlug}
                moduleSlug={moduleSlug}
                lessonSlug={lessonSlug}
              />
              <LessonRealization
                key={`realization/${userId}/${courseSlug}/${moduleSlug}/${lessonSlug}`}
                userId={userId}
                courseSlug={courseSlug}
                moduleSlug={moduleSlug}
                lessonSlug={lessonSlug}
              />
            </Stack>
          </Box>
        </>
      )}
    </Stack>
  )
}
