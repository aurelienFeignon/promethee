import {
  Alert,
  Button,
  Card,
  CardActions,
  CardContent,
  Stack,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import type { CourseSummary } from '@promethee/api-client'

export function CourseCard({
  course,
  language,
}: {
  course: CourseSummary
  language: string
}) {
  const { t } = useTranslation('curriculum')
  return (
    <Card
      component="article"
      variant="outlined"
      sx={{
        borderRadius: `${designTokens.radius.card}px`,
        display: 'flex',
        flexDirection: 'column',
        borderBlockStart: 4,
        borderBlockStartColor: 'primary.main',
      }}
    >
      <CardContent sx={{ flex: 1 }}>
        <Stack spacing={2} lang={course.locale}>
          <Typography component="h2" variant="h5">
            {course.title}
          </Typography>
          <Typography color="text.secondary">{course.summary}</Typography>
        </Stack>
      </CardContent>
      <CardActions sx={{ px: 4, pb: 4 }}>
        <Stack spacing={2}>
          {course.locale !== language && (
            <Alert severity="info">{t('frenchFallback')}</Alert>
          )}
          <Button
            component={Link}
            to={`/paths/${course.slug}`}
            variant="contained"
            sx={{
              alignSelf: 'flex-start',
              minHeight: designTokens.touchSize,
            }}
          >
            {t('openCourse')}
          </Button>
        </Stack>
      </CardActions>
    </Card>
  )
}
