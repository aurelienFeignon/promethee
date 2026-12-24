import {
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import type { CourseProgress, CourseSummary } from '@promethee/api-client'
import { courseArt } from './coursePresentation'
import { CourseAudience } from './CourseAudience'
import { FallbackNotice } from './FallbackNotice'
import { LessonProgress } from './CourseProgress'

export function CourseCard({
  course,
  language,
  featured = false,
  headingLevel = 'h2',
  learnerAge = null,
  progress,
}: {
  course: CourseSummary
  language: string
  featured?: boolean
  headingLevel?: 'h2' | 'h3'
  /** Age of the signed-in learner, to mark the courses suited to it. */
  learnerAge?: number | null
  /** Progress of the signed-in learner, once loaded. */
  progress?: CourseProgress
}) {
  const { t } = useTranslation('curriculum')
  const art = courseArt.get(course.slug)
  return (
    <Card
      component="article"
      sx={{
        overflow: 'hidden',
        display: 'grid',
        gridTemplateColumns: {
          sm: featured && art ? 'minmax(210px, 4fr) minmax(0, 6fr)' : '1fr',
        },
      }}
    >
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
            minHeight: { sm: featured ? 220 : 0 },
            maxHeight: { xs: 215, sm: featured ? 'none' : 210 },
            objectFit: 'cover',
          }}
        />
      )}
      <CardContent
        sx={{ p: { xs: 4, sm: 6 }, '&:last-child': { pb: { xs: 4, sm: 6 } } }}
      >
        <Stack spacing={3} sx={{ height: '100%', justifyContent: 'center' }}>
          <Stack spacing={2} lang={course.locale}>
            <Typography
              component={headingLevel}
              variant={featured ? 'h5' : 'h6'}
            >
              {course.title}
            </Typography>
            <Typography color="text.secondary">{course.summary}</Typography>
          </Stack>
          <CourseAudience audience={course.audience} learnerAge={learnerAge} />
          <FallbackNotice visible={course.locale !== language} />
          {progress && <LessonProgress progress={progress} />}
          <Button
            component={Link}
            to={`/paths/${course.slug}`}
            variant={featured ? 'contained' : 'outlined'}
            endIcon={<WorkshopIcon icon="next" />}
            sx={{ alignSelf: 'flex-start' }}
          >
            {t('openCourse')}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  )
}
