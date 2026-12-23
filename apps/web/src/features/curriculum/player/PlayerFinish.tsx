import type { Ref } from 'react'
import { Button, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WorkshopIcon } from '../../../components/WorkshopIcon'
import { LessonCompletion, useCompletionStatus } from '../LessonCompletion'
import type { LessonRef } from '../ReadingBookmark'
import type { Lesson, LessonLink } from '../lessonNavigation'
import { Celebration } from './Celebration'
import { playerButtonSx } from './PlayerActions'

/**
 * End screen: the flame celebrates the lesson walked through, then the
 * existing completion action, its badges and the way to the next lesson.
 * Nothing here counts points the API does not give.
 */
export function PlayerFinish({
  lessonRef,
  lesson,
  next,
  headingRef,
  reducedMotion,
}: {
  lessonRef: LessonRef
  lesson: Lesson
  next: LessonLink | null
  headingRef: Ref<HTMLHeadingElement>
  reducedMotion: boolean
}) {
  const { t } = useTranslation('curriculum')
  const completed = Boolean(useCompletionStatus(lessonRef).data?.completedAt)
  return (
    <Stack spacing={5} sx={{ textAlign: 'center', alignItems: 'stretch' }}>
      <Celebration reducedMotion={reducedMotion} />
      <Stack spacing={2}>
        <Typography
          component="h2"
          variant="h1"
          ref={headingRef}
          tabIndex={-1}
          sx={{ outline: 'none', fontSize: 'clamp(1.75rem, 5vw, 2.25rem)' }}
        >
          {t('playerEndTitle')}
        </Typography>
        <Typography color="text.secondary">
          {t('playerEndSummary', {
            count: lesson.steps.length,
            lesson: lesson.title,
          })}
        </Typography>
      </Stack>
      <Stack spacing={3} sx={{ textAlign: 'start' }}>
        <LessonCompletion {...lessonRef} />
        {next && (
          <Button
            component={Link}
            to={next.path}
            variant={completed ? 'contained' : 'outlined'}
            endIcon={<WorkshopIcon icon="next" />}
            sx={playerButtonSx}
          >
            {t('playerNextLesson')}
          </Button>
        )}
      </Stack>
    </Stack>
  )
}
