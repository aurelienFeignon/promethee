import { useEffect } from 'react'
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { createApiClient } from '@promethee/api-client'
import type { Profile } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useTranslation } from 'react-i18next'
import { PageHeading } from './components/PageHeading'
import { SurfacePanel } from './components/SurfacePanel'
import { QueryState } from './components/QueryState'
import { EmptyState } from './components/EmptyState'
import { SectionTitle } from './components/SectionTitle'
import { CourseCard } from './features/curriculum/CourseCard'
import { ResumeCard } from './features/curriculum/ResumeCard'
import { featuredCourse } from './features/curriculum/coursePresentation'
import { lessonPath } from './features/curriculum/lessonPath'
import { raisedSx } from './theme'

// A row of two tiles on small screens, a column beside the welcome text.
const metricSx = {
  p: 3,
  flex: { xs: '1 1 8rem', md: '0 0 auto' },
  minWidth: { md: 130 },
} as const

export default function App({ profile }: { profile?: Profile }) {
  const { t, i18n } = useTranslation([
    'common',
    'dashboard',
    'auth',
    'curriculum',
  ])
  const language = resolveLocale(i18n.resolvedLanguage)
  const client = createApiClient({ getLanguage: () => language })
  const info = useQuery({
    queryKey: ['info', language],
    queryFn: ({ signal }) => client.getInfo(signal),
    retry: false,
  })
  const catalog = useQuery({
    queryKey: ['catalog', language],
    queryFn: ({ signal }) => client.getCatalog(signal),
    enabled: Boolean(profile?.privileges.includes('courses.read')),
    retry: false,
  })
  const recent = useQuery({
    queryKey: ['learning-history', profile?.id, 1, language],
    queryFn: ({ signal }) => client.getLearningHistory(1, signal),
    enabled: Boolean(profile?.privileges.includes('courses.read')),
    retry: false,
  })
  useEffect(() => {
    document.title = t('common:brand')
  }, [t])

  const featured = featuredCourse(catalog.data)
  const latest = recent.data?.entries[0]
  return (
    <Stack component="main" spacing={5}>
      <Paper
        component="section"
        sx={{
          px: { xs: 4, md: 8 },
          py: { xs: 6, md: 9 },
          backgroundImage:
            'radial-gradient(ellipse at 65% 60%, color-mix(in srgb, var(--mui-palette-info-main) 14%, transparent), transparent 62%), radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--mui-palette-primary-main) 17%, transparent), transparent 55%)',
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gap: 4,
            gridTemplateColumns: { md: 'minmax(0, 1fr) auto' },
            alignItems: 'center',
          }}
        >
          <Stack spacing={3}>
            {profile && (
              <Typography variant="overline" color="primary.main">
                {t(`auth:${profile.role}`)}
              </Typography>
            )}
            <PageHeading
              title={
                profile
                  ? t('auth:welcome', { name: profile.displayName })
                  : t('common:brand')
              }
              summary={t('common:tagline')}
              hero
            />
            {profile && (
              <Button
                component={Link}
                to="/paths"
                variant="contained"
                sx={{ alignSelf: 'start' }}
              >
                {t('dashboard:explore')}
              </Button>
            )}
          </Stack>
          {profile && (
            <Stack
              direction={{ xs: 'row', md: 'column' }}
              spacing={3}
              useFlexGap
              sx={{ flexWrap: 'wrap' }}
            >
              {catalog.data && (
                <Box sx={{ ...raisedSx, ...metricSx }}>
                  <Typography variant="h5" color="primary.main">
                    {t('dashboard:metric', { count: catalog.data.length })}
                  </Typography>
                  <Typography variant="overline" color="text.secondary">
                    {t('dashboard:published')}
                  </Typography>
                </Box>
              )}
              {recent.data && (
                <Box sx={{ ...raisedSx, ...metricSx }}>
                  <Typography variant="h5" color="info.main">
                    {t(
                      recent.data.hasMore
                        ? 'dashboard:metricMore'
                        : 'dashboard:metric',
                      { count: recent.data.entries.length },
                    )}
                  </Typography>
                  <Typography variant="overline" color="text.secondary">
                    {t('dashboard:completed')}
                  </Typography>
                </Box>
              )}
            </Stack>
          )}
        </Box>
      </Paper>
      {profile?.privileges.includes('courses.read') && (
        <ResumeCard userId={profile.id} />
      )}
      {profile && (
        <Box
          sx={{
            display: 'grid',
            gap: 4,
            gridTemplateColumns: { lg: 'minmax(0, 2fr) minmax(0, 1fr)' },
          }}
        >
          <Stack
            component="section"
            aria-labelledby="dashboard-learning"
            spacing={3}
          >
            <SectionTitle id="dashboard-learning" icon="paths" tone="primary">
              {t('dashboard:learning')}
            </SectionTitle>
            <QueryState
              loading={catalog.isPending}
              loadingText={t('curriculum:loading')}
              error={catalog.error}
              fetching={catalog.isFetching}
              retry={() => void catalog.refetch()}
            />
            {featured && (
              <CourseCard
                course={featured}
                language={language}
                learnerAge={profile.age}
                featured
                headingLevel="h3"
              />
            )}
            {catalog.isSuccess && !featured && (
              <EmptyState icon="paths" title={t('curriculum:empty')} />
            )}
          </Stack>
          <Stack
            component="section"
            aria-labelledby="dashboard-recent"
            spacing={3}
          >
            <SectionTitle id="dashboard-recent" icon="history">
              {t('dashboard:recent')}
            </SectionTitle>
            <SurfacePanel>
              <Stack spacing={3}>
                <QueryState
                  loading={recent.isPending}
                  loadingText={t('curriculum:loadingCompletion')}
                  error={recent.error}
                  fetching={recent.isFetching}
                  retry={() => void recent.refetch()}
                />
                {latest && (
                  <Button
                    component={Link}
                    to={lessonPath(
                      latest.courseSlug,
                      latest.moduleSlug,
                      latest.lessonSlug,
                    )}
                    lang={latest.locale}
                  >
                    {latest.title}
                  </Button>
                )}
                {recent.isSuccess && !latest && (
                  <Typography color="text.secondary">
                    {t('curriculum:historyEmpty')}
                  </Typography>
                )}
                <Button
                  component={Link}
                  to="/progress/history"
                  variant="outlined"
                  sx={{ alignSelf: 'start' }}
                >
                  {t('curriculum:history')}
                </Button>
              </Stack>
            </SurfacePanel>
          </Stack>
        </Box>
      )}
      <SurfacePanel labelId="api-status">
        <Stack spacing={2}>
          <Typography id="api-status" component="h2" variant="overline">
            {t('dashboard:status')}
          </Typography>
          <QueryState
            loading={info.isPending}
            error={info.error}
            fetching={info.isFetching}
            loadingText={t('dashboard:loading')}
            retry={() => void info.refetch()}
          />
          {info.isSuccess && (
            <Alert severity="success" variant="outlined" role="status">
              {t('dashboard:connected', {
                name: info.data.name,
                version: info.data.apiVersion,
              })}
            </Alert>
          )}
        </Stack>
      </SurfacePanel>
    </Stack>
  )
}
