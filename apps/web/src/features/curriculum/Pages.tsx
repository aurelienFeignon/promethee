import { Box, Button, Paper, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { courseArt, featuredCourse } from './coursePresentation'
import { useCourseQuery, useLearningProgress } from './curriculumQueries'
import { FallbackNotice } from './FallbackNotice'
import { CourseCard } from './CourseCard'
import { CourseAudience } from './CourseAudience'
import { LessonProgress } from './CourseProgress'
import { ModulePath } from './ModulePath'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { EmptyState } from '../../components/EmptyState'
import { WorkshopIcon } from '../../components/WorkshopIcon'

function useCurriculum() {
  const { t, i18n } = useTranslation('curriculum')
  const language = resolveLocale(i18n.resolvedLanguage)
  return {
    t,
    language,
    client: createApiClient({ getLanguage: () => language }),
  }
}

/** Progress query of the signed-in learner and its error state. */
function useProgressOf(userId: string | undefined) {
  const { t } = useTranslation('curriculum')
  const progress = useLearningProgress(userId)
  const courses = new Map(
    progress.data?.courses.map((course) => [course.slug, course]),
  )
  const state = (
    <QueryState
      loading={false}
      loadingText={t('loadingCompletion')}
      error={progress.error}
      fetching={progress.isFetching}
      retry={() => void progress.refetch()}
    />
  )
  return { courses, state }
}

export function CatalogPage({
  learnerAge = null,
  userId,
}: {
  /** Age of the signed-in learner, to mark the courses suited to it. */
  learnerAge?: number | null
  /** Signed-in learner whose progress is shown on each course. */
  userId?: string
}) {
  const { t, language, client } = useCurriculum()
  const query = useQuery({
    queryKey: ['catalog', language],
    queryFn: ({ signal }) => client.getCatalog(signal),
    retry: false,
  })
  const progress = useProgressOf(userId)
  const featured = featuredCourse(query.data)
  return (
    <Stack component="main" spacing={5} sx={{ py: 2 }}>
      <PageHeading eyebrow={t('catalogEyebrow')} title={t('catalog')} />
      <QueryState
        loading={query.isPending}
        loadingText={t('loading')}
        error={query.error}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
      />
      {progress.state}
      {query.data?.length === 0 && (
        <EmptyState icon="paths" title={t('empty')} />
      )}
      {featured && (
        <CourseCard
          course={featured}
          language={language}
          learnerAge={learnerAge}
          progress={progress.courses.get(featured.slug)}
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
              progress={progress.courses.get(course.slug)}
            />
          ))}
      </Box>
    </Stack>
  )
}

export function CoursePage({ userId }: { userId?: string }) {
  const { courseSlug = '' } = useParams()
  const { t, language } = useCurriculum()
  const query = useCourseQuery(courseSlug)
  const progress = useProgressOf(userId)
  const course = query.data
  const courseProgress = progress.courses.get(courseSlug)
  const art = courseArt.get(courseSlug)
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <Button
        component={Link}
        to="/paths"
        startIcon={<WorkshopIcon icon="previous" />}
        sx={{ alignSelf: 'flex-start' }}
      >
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
          <Paper
            component="section"
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                md: art ? 'minmax(0, 3fr) minmax(200px, 2fr)' : '1fr',
              },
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
              {courseProgress && <LessonProgress progress={courseProgress} />}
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
          </Paper>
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
          {progress.state}
          <ModulePath course={course} progress={courseProgress} />
        </>
      )}
    </Stack>
  )
}
