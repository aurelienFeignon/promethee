import { useEffect } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { createApiClient } from '@promethee/api-client'
import type { Profile } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useTranslation } from 'react-i18next'
import { PageHeading } from './components/PageHeading'
import { SurfacePanel } from './components/SurfacePanel'
import { QueryState } from './components/QueryState'
import { CourseCard } from './features/curriculum/CourseCard'
import { featuredCourse } from './features/curriculum/coursePresentation'
import { lessonPath } from './features/curriculum/lessonPath'
import { designTokens } from '@promethee/design-tokens'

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
    enabled: Boolean(profile),
    retry: false,
  })
  const recent = useQuery({
    queryKey: ['learning-history', profile?.id, 1, language],
    queryFn: ({ signal }) => client.getLearningHistory(1, signal),
    enabled: Boolean(profile),
    retry: false,
  })
  useEffect(() => {
    document.title = t('common:brand')
  }, [t])

  const featured = featuredCourse(catalog.data)
  const latest = recent.data?.entries[0]
  return (
    <Stack component="main" spacing={5}>
      <Box
        component="section"
        sx={{
          px: { xs: 5, md: 8 },
          py: { xs: 6, md: 9 },
          borderRadius: `${designTokens.radius.card}px`,
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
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
            />
            {profile && (
              <Button
                component={Link}
                to="/paths"
                variant="contained"
                sx={{ alignSelf: 'start', minHeight: designTokens.touchSize }}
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
                <Box
                  sx={{
                    minWidth: 130,
                    p: 3,
                    bgcolor: 'action.hover',
                    borderRadius: 2,
                  }}
                >
                  <Typography variant="h5" color="primary.main">
                    {t('dashboard:metric', { count: catalog.data.length })}
                  </Typography>
                  <Typography variant="overline" color="text.secondary">
                    {t('dashboard:published')}
                  </Typography>
                </Box>
              )}
              {recent.data && (
                <Box
                  sx={{
                    minWidth: 130,
                    p: 3,
                    bgcolor: 'action.hover',
                    borderRadius: 2,
                  }}
                >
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
      </Box>
      {profile && (
        <Box
          sx={{
            display: 'grid',
            gap: 4,
            gridTemplateColumns: { lg: 'minmax(0, 2fr) minmax(0, 1fr)' },
          }}
        >
          <Stack spacing={3}>
            <Typography
              component="h2"
              variant="h5"
              sx={{ pl: 3, borderLeft: 4, borderColor: 'primary.main' }}
            >
              {t('dashboard:learning')}
            </Typography>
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
              <SurfacePanel>
                <Typography>{t('curriculum:empty')}</Typography>
              </SurfacePanel>
            )}
          </Stack>
          <Stack spacing={3}>
            <Typography
              component="h2"
              variant="h5"
              sx={{ pl: 3, borderLeft: 4, borderColor: 'info.main' }}
            >
              {t('dashboard:recent')}
            </Typography>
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
