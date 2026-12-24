import { Button, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { monoMetaSx } from '../../theme'
import { useLearningResume } from './curriculumQueries'
import { IconTile, MetaLabel } from '../../components/SectionTitle'
import { lessonPlayPath } from './lessonPath'
import { percent, StepProgress } from './ProgressBars'

/**
 * « Reprendre mon apprentissage » card of the dashboard: the lesson chosen
 * by the API, its bookmarked step and a link to the step-by-step player.
 */
export function ResumeCard({ userId }: { userId: string }) {
  const { t } = useTranslation(['dashboard', 'curriculum'])
  const query = useLearningResume(userId)
  const resume = query.data?.resume
  const step = resume?.step
    ? {
        label: t('curriculum:playerProgress', {
          step: resume.step,
          count: resume.lesson.stepCount,
        }),
        value: percent(resume.step, resume.lesson.stepCount),
      }
    : null
  return (
    <SurfacePanel labelId="resume-title">
      <Stack spacing={4}>
        <Stack direction="row" spacing={3} sx={{ alignItems: 'center' }}>
          <IconTile icon="bookmark" tone="primary" />
          <Typography
            id="resume-title"
            component="h2"
            variant="overline"
            color="primary.main"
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
              <Typography sx={{ ...monoMetaSx, color: 'info.main' }}>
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
                {step?.label ?? t('resumeNext')}
              </MetaLabel>
              <MetaLabel icon="clock">
                {t('curriculum:duration', { minutes: resume.lesson.minutes })}
              </MetaLabel>
            </Stack>
            {step && <StepProgress {...step} />}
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
              {step ? t('resumeAction') : t('resumeStart')}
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
    </SurfacePanel>
  )
}
