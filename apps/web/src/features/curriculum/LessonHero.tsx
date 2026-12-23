import type { ReactNode } from 'react'
import { Breadcrumbs, Link, Paper, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { PageHeading } from '../../components/PageHeading'
import { MetaLabel } from './LessonSectionTitle'
import type { Lesson, LessonPlace } from './lessonNavigation'

const mono = `"${designTokens.font.mono}", ui-monospace, monospace`

/**
 * Lesson header of the Stitch lesson screens: breadcrumb, title, summary and
 * metadata chips inside one card.
 */
export function LessonHero({
  lesson,
  course,
  place,
  children,
}: {
  lesson: Lesson
  /** The published course, once loaded, to name it in the breadcrumb. */
  course?: { title: string; locale: string }
  place: LessonPlace | null
  children?: ReactNode
}) {
  const { t } = useTranslation('curriculum')
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 4, sm: 6, md: 8 },
        borderRadius: `${designTokens.radius.card}px`,
      }}
    >
      <Stack spacing={4}>
        <Breadcrumbs
          aria-label={t('breadcrumb')}
          sx={{
            fontFamily: mono,
            fontSize: '0.8125rem',
            '& .MuiBreadcrumbs-ol': { rowGap: 1 },
          }}
        >
          <Link
            component={RouterLink}
            to={`/paths/${lesson.courseSlug}`}
            lang={course?.locale}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: designTokens.touchSize,
              color: 'info.main',
              fontFamily: 'inherit',
              fontWeight: 600,
            }}
          >
            {course?.title ?? t('backToCourse')}
          </Link>
          {place && (
            <Typography
              lang={place.moduleLocale}
              sx={{ font: 'inherit', color: 'text.secondary' }}
            >
              {place.moduleTitle}
            </Typography>
          )}
          {place && (
            <Typography
              aria-current="page"
              sx={{ font: 'inherit', fontWeight: 600, color: 'primary.main' }}
            >
              {t('lessonPosition', {
                position: place.position,
                count: place.count,
              })}
            </Typography>
          )}
        </Breadcrumbs>
        <PageHeading
          title={lesson.title}
          summary={lesson.summary}
          language={lesson.locale}
        />
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
          <MetaLabel icon="clock">
            {t('duration', { minutes: lesson.minutes })}
          </MetaLabel>
          <MetaLabel icon="steps" tone="secondary">
            {t('stepCount', { count: lesson.steps.length })}
          </MetaLabel>
        </Stack>
        {children}
      </Stack>
    </Paper>
  )
}
