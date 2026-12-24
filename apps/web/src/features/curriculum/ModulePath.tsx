import {
  Box,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { CourseProgress } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { glow, monoFontFamily, toneTint } from '../../theme'
import { statusPresentation } from './CourseProgress'
import { SectionTitle, MetaLabel } from '../../components/SectionTitle'
import { lessonPath } from './lessonPath'

interface PathCourse {
  slug: string
  modules: {
    slug: string
    title: string
    locale: string
    lessons: { slug: string; title: string; locale: string; minutes: number }[]
  }[]
}

const marker = 28
const indent = 10

/**
 * Vertical path of the course modules, as in the Stitch course detail: a
 * marker per module on a connecting line, its state in words and its
 * lessons. Without progress, the modules are only numbered.
 */
export function ModulePath({
  course,
  progress,
}: {
  course: PathCourse
  progress?: CourseProgress
}) {
  const { t } = useTranslation('curriculum')
  const modules = new Map(progress?.modules.map((entry) => [entry.slug, entry]))
  return (
    <Stack component="section" aria-labelledby="learning-path" spacing={4}>
      <SectionTitle id="learning-path" icon="paths" tone="primary">
        {t('learningPath')}
      </SectionTitle>
      <Box
        component="ol"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          pl: indent,
          display: 'grid',
          gap: 4,
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            left: marker / 2 - 1,
            top: marker,
            bottom: marker,
            width: 2,
            bgcolor: 'divider',
          },
        }}
      >
        {course.modules.map((module, index) => {
          const state = modules.get(module.slug)
          const { icon, tone } = state
            ? statusPresentation[state.status]
            : { icon: undefined, tone: undefined }
          const current = state?.status === 'IN_PROGRESS'
          const headingId = `module-${module.slug}`
          return (
            <Box component="li" key={module.slug} sx={{ position: 'relative' }}>
              <Box
                aria-hidden="true"
                sx={{
                  position: 'absolute',
                  left: (theme) => `calc(-1 * ${theme.spacing(indent)})`,
                  top: { xs: 18, sm: 26 },
                  width: marker,
                  height: marker,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontFamily: monoFontFamily,
                  fontSize: '0.8125rem',
                  fontWeight: 700,
                  color: tone ? `${tone}.main` : 'text.secondary',
                  bgcolor: tone ? toneTint(tone, 20) : 'background.raised',
                  border: 2,
                  borderColor: tone ? `${tone}.main` : 'divider',
                  '& .MuiSvgIcon-root': { fontSize: '1rem' },
                }}
              >
                {icon ? <WorkshopIcon icon={icon} /> : index + 1}
              </Box>
              <Paper
                component="section"
                aria-labelledby={headingId}
                sx={{
                  p: { xs: 4, sm: 6 },
                  // A flame contour and halo mark the module in progress.
                  ...(current && {
                    borderColor: 'primary.main',
                    boxShadow: `0 0 20px -4px ${glow(35)}`,
                  }),
                }}
              >
                <Stack
                  direction="row"
                  spacing={3}
                  useFlexGap
                  sx={{
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                  }}
                >
                  <Stack spacing={1} sx={{ minWidth: 0, flex: '1 1 14rem' }}>
                    <Typography
                      variant="overline"
                      sx={{
                        lineHeight: 1.6,
                        color: tone ? `${tone}.main` : 'text.secondary',
                      }}
                    >
                      {state
                        ? t('moduleStatus', {
                            position: index + 1,
                            status: state.status,
                          })
                        : t('moduleNumber', { position: index + 1 })}
                    </Typography>
                    <Typography
                      id={headingId}
                      component="h3"
                      variant="h6"
                      lang={module.locale}
                    >
                      {module.title}
                    </Typography>
                  </Stack>
                  {state && (
                    <MetaLabel tone={tone}>
                      {t('lessonsProgress', {
                        completed: state.completedLessons,
                        total: state.totalLessons,
                      })}
                    </MetaLabel>
                  )}
                </Stack>
                {current && (
                  <LinearProgress
                    variant="determinate"
                    value={Math.round(
                      (state.completedLessons / state.totalLessons) * 100,
                    )}
                    aria-label={t('lessonsProgressLabel', {
                      completed: state.completedLessons,
                      total: state.totalLessons,
                    })}
                    sx={{ mt: 3, height: 6 }}
                  />
                )}
                <List disablePadding sx={{ mt: 2 }}>
                  {module.lessons.map((lesson) => (
                    <ListItem key={lesson.slug} disablePadding>
                      <ListItemButton
                        component={Link}
                        to={lessonPath(course.slug, module.slug, lesson.slug)}
                        divider
                        sx={{
                          borderRadius: 1,
                          minHeight: designTokens.touchSize,
                        }}
                      >
                        <ListItemText
                          primary={
                            <span lang={lesson.locale}>{lesson.title}</span>
                          }
                          secondary={t('duration', {
                            minutes: lesson.minutes,
                          })}
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              </Paper>
            </Box>
          )
        })}
      </Box>
    </Stack>
  )
}
