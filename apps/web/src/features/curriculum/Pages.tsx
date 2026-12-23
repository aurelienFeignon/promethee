import {
  Box,
  Button,
  List,
  ListItem,
  Paper,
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
import { useCourseQuery } from './curriculumQueries'
import { FallbackNotice } from './FallbackNotice'
import { lessonPath } from './lessonPath'
import { CourseCard } from './CourseCard'
import { CourseAudience } from './CourseAudience'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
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
      <PageHeading eyebrow={t('catalogEyebrow')} title={t('catalog')} />
      <QueryState
        loading={query.isPending}
        loadingText={t('loading')}
        error={query.error}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
      />
      {query.data?.length === 0 && (
        <EmptyState icon="paths" title={t('empty')} />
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
  const { t, language } = useCurriculum()
  const query = useCourseQuery(courseSlug)
  const course = query.data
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
