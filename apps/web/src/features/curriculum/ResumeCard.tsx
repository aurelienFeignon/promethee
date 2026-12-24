import { Button, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { QueryState } from '../../components/QueryState'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { monoFontFamily } from '../../theme'
import { useLearningResume } from './curriculumQueries'
import { IconTile, MetaLabel } from '../../components/SectionTitle'
import { lessonPlayPath } from './lessonPath'

/**
 * « Reprendre mon apprentissage » card of the dashboard: the lesson chosen
 * by the API, its bookmarked step and a link to the step-by-step player.
 */
export function ResumeCard({ userId }: { userId: string }) {
  const { t } = useTranslation(['dashboard', 'curriculum'])
  const query = useLearningResume(userId)
  const resume = query.data?.resume
  return (
    <Paper
      component="section"
      aria-labelledby="resume-title"
      sx={{ p: { xs: 4, sm: 6 } }}
    >
      <Stack spacing={4}>
        <Stack direction="row" spacing={3} sx={{ alignItems: 'center' }}>
          <IconTile icon="bookmark" tone="primary" />
          <Typography
            id="resume-title"
            component="h2"
            variant="overline"
            color="primary.main"
            sx={{ lineHeight: 1.6 }}
          >
            {t('resumeTitle')}
          </Typography>
        </Stack>
        <QueryState
          loading={query.isPending}
          loadingText={t('resumeLoading')}
          error={query.error}
          fetching={query.isFetching}
          retry={() => void query.refetch()}
        />
        {resume && (
          <>
            <Stack spacing={1}>
              <Typography
                sx={{
                  fontFamily: monoFontFamily,
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  color: 'info.main',
                }}
              >
                <span lang={resume.course.locale}>{resume.course.title}</span>
                {' · '}
                <span lang={resume.module.locale}>{resume.module.title}</span>
              </Typography>
              <Typography
                component="h3"
                variant="h5"
                lang={resume.lesson.locale}
              >
                {resume.lesson.title}
              </Typography>
            </Stack>
            <Stack
              direction="row"
              spacing={2}
              useFlexGap
              sx={{ flexWrap: 'wrap' }}
            >
              <MetaLabel icon="steps" tone="primary">
                {resume.step
                  ? t('curriculum:playerProgress', {
                      step: resume.step,
                      count: resume.lesson.stepCount,
                    })
                  : t('resumeNext')}
              </MetaLabel>
              <MetaLabel icon="clock">
                {t('curriculum:duration', { minutes: resume.lesson.minutes })}
              </MetaLabel>
            </Stack>
            {resume.step && (
              <LinearProgress
                variant="determinate"
                value={Math.round(
                  Math.min(resume.step / resume.lesson.stepCount, 1) * 100,
                )}
                aria-label={t('curriculum:playerProgress', {
                  step: resume.step,
                  count: resume.lesson.stepCount,
                })}
                sx={{ height: 12 }}
              />
            )}
            <Button
              component={Link}
              to={lessonPlayPath(
                resume.course.slug,
                resume.module.slug,
                resume.lesson.slug,
              )}
              variant="contained"
              endIcon={<WorkshopIcon icon="next" />}
              sx={{ alignSelf: { sm: 'flex-start' } }}
            >
              {resume.step ? t('resumeAction') : t('resumeStart')}
            </Button>
          </>
        )}
        {query.isSuccess && !resume && (
          <Stack spacing={3} sx={{ alignItems: 'flex-start' }}>
            <Typography color="text.secondary">{t('resumeEmpty')}</Typography>
            <Button component={Link} to="/paths" variant="outlined">
              {t('resumeChoose')}
            </Button>
          </Stack>
        )}
      </Stack>
    </Paper>
  )
}
