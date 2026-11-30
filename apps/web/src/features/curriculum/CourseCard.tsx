import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import type { CourseSummary } from '@promethee/api-client'
import freecadArt from '../../assets/stitch/freecad.jpg'

export function CourseCard({
  course,
  language,
  featured = false,
  headingLevel = 'h2',
}: {
  course: CourseSummary
  language: string
  featured?: boolean
  headingLevel?: 'h2' | 'h3'
}) {
  const { t } = useTranslation('curriculum')
  const art = course.slug === 'freecad' ? freecadArt : undefined
  return (
    <Card
      component="article"
      variant="outlined"
      sx={{
        borderRadius: `${designTokens.radius.card}px`,
        overflow: 'hidden',
        display: 'grid',
        gridTemplateColumns: {
          sm: featured && art ? 'minmax(210px, 4fr) minmax(0, 6fr)' : '1fr',
        },
        borderLeft: featured ? 4 : 1,
        borderLeftColor: featured ? 'primary.main' : 'divider',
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
          {course.locale !== language && (
            <Alert severity="info">{t('frenchFallback')}</Alert>
          )}
          <Button
            component={Link}
            to={`/paths/${course.slug}`}
            variant={featured ? 'contained' : 'outlined'}
            sx={{ alignSelf: 'flex-start', minHeight: designTokens.touchSize }}
          >
            {t('openCourse')}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  )
}
