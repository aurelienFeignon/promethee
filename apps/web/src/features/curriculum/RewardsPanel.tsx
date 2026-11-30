import { Box, Chip, LinearProgress, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { WorkshopIcon } from '../../components/WorkshopIcon'

export function RewardsPanel({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation('skills')
  const language = resolveLocale(i18n.resolvedLanguage)
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium' })
  const rewards = useQuery({
    queryKey: ['learning-rewards', userId],
    queryFn: ({ signal }) =>
      createApiClient({ getLanguage: () => language }).getRewards(signal),
    retry: false,
  })
  const badges = rewards.data?.badges ?? []
  const earned = badges.filter((badge) => badge.earnedAt).length

  return (
    <SurfacePanel labelId="learning-rewards">
      <Stack spacing={3}>
        <Typography id="learning-rewards" component="h2" variant="h5">
          {t('rewardsTitle')}
        </Typography>
        <QueryState
          loading={rewards.isPending}
          loadingText={t('rewardsLoading')}
          error={rewards.error}
          fetching={rewards.isFetching}
          retry={() => void rewards.refetch()}
        />
        {rewards.data && (
          <>
            <Stack
              direction="row"
              spacing={2}
              useFlexGap
              sx={{ flexWrap: 'wrap' }}
            >
              <Chip
                color="primary"
                label={t('points', { count: rewards.data.points })}
              />
              <Chip
                variant="outlined"
                label={t('completedLessons', { count: rewards.data.lessons })}
              />
              <Chip
                variant="outlined"
                label={t('badgeCount', { earned, total: badges.length })}
              />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t('pointsRule')}
            </Typography>
            <Box
              component="ul"
              sx={{
                listStyle: 'none',
                p: 0,
                m: 0,
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: 'repeat(2, minmax(0, 1fr))',
                },
              }}
            >
              {badges.map(({ id, current, goal, earnedAt }) => {
                const label = t(`rewards.${id}.title`)
                return (
                  <Stack
                    key={id}
                    component="li"
                    spacing={1}
                    sx={{
                      p: 2,
                      border: 1,
                      borderColor: earnedAt ? 'primary.main' : 'divider',
                      borderRadius: 2,
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{
                        alignItems: 'center',
                        color: earnedAt ? 'primary.main' : 'text.primary',
                      }}
                    >
                      <WorkshopIcon icon="skills" />
                      <Typography component="h3" variant="subtitle1">
                        {label}
                      </Typography>
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {t(`rewards.${id}.criterion`)}
                    </Typography>
                    {earnedAt ? (
                      <Typography
                        component="time"
                        dateTime={earnedAt}
                        variant="body2"
                      >
                        {t('earned', { date: date.format(new Date(earnedAt)) })}
                      </Typography>
                    ) : (
                      <>
                        <LinearProgress
                          aria-label={label}
                          variant="determinate"
                          value={(100 * current) / goal}
                        />
                        <Typography variant="body2" color="text.secondary">
                          {t('badgeProgress', { current, goal })}
                        </Typography>
                      </>
                    )}
                  </Stack>
                )
              })}
            </Box>
          </>
        )}
      </Stack>
    </SurfacePanel>
  )
}
