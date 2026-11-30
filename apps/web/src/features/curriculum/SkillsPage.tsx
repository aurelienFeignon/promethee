import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { lessonPath } from './lessonPath'

export function SkillsPage({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation('skills')
  const language = resolveLocale(i18n.resolvedLanguage)
  const dates = new Intl.DateTimeFormat(language, { dateStyle: 'medium' })
  const skills = useQuery({
    queryKey: ['skills', userId, language],
    queryFn: ({ signal }) =>
      createApiClient({ getLanguage: () => language }).getSkills(signal),
    retry: false,
  })
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <PageHeading title={t('title')} />
      <QueryState
        loading={skills.isPending}
        loadingText={t('loading')}
        error={skills.error}
        fetching={skills.isFetching}
        retry={() => void skills.refetch()}
      />
      {skills.data?.length === 0 && (
        <SurfacePanel>
          <Typography>{t('empty')}</Typography>
        </SurfacePanel>
      )}
      {skills.data?.map(
        ({
          skill,
          badge,
          level,
          earnedAt,
          exercisePassedAt,
          exerciseAvailable,
          evidence,
        }) => (
          <SurfacePanel key={skill} labelId={skill}>
            <Stack spacing={3}>
              <Typography id={skill} component="h2" variant="h5">
                {t(skill)}
              </Typography>
              <Chip
                variant="outlined"
                label={t(level)}
                sx={{ alignSelf: 'flex-start' }}
              />
              <Box>
                <Typography component="h3" variant="h6">
                  {t(badge)}
                </Typography>
                {earnedAt ? (
                  <Typography
                    component="time"
                    dateTime={earnedAt}
                    color="text.secondary"
                  >
                    {t('earned', { date: dates.format(new Date(earnedAt)) })}
                  </Typography>
                ) : (
                  <Typography color="text.secondary">
                    {t('criterion')}
                  </Typography>
                )}
              </Box>
              {exerciseAvailable && (
                <Box>
                  <Typography component="h3" variant="h6">
                    {t('exerciseEvidence')}
                  </Typography>
                  {exercisePassedAt ? (
                    <Typography
                      component="time"
                      dateTime={exercisePassedAt}
                      color="text.secondary"
                    >
                      {t('passedExercise', {
                        date: dates.format(new Date(exercisePassedAt)),
                      })}
                    </Typography>
                  ) : (
                    <Typography color="text.secondary">
                      {t('guidedCriterion')}
                    </Typography>
                  )}
                </Box>
              )}
              <Button
                component={Link}
                to={lessonPath(
                  evidence.courseSlug,
                  evidence.moduleSlug,
                  evidence.lessonSlug,
                )}
                lang={evidence.locale}
                sx={{
                  alignSelf: 'flex-start',
                  minHeight: designTokens.touchSize,
                }}
              >
                {evidence.title}
              </Button>
            </Stack>
          </SurfacePanel>
        ),
      )}
    </Stack>
  )
}
