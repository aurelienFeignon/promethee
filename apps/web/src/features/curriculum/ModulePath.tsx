import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Course, CourseProgress } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { SurfacePanel } from '../../components/SurfacePanel'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { glow, monoMetaSx, toneTint } from '../../theme'
import { statusPresentation, type StatusPresentation } from './CourseProgress'
import { SectionTitle, MetaLabel } from '../../components/SectionTitle'
import { lessonPath } from './lessonPath'
import { LessonsBar } from './ProgressBars'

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
  course: Course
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
          const { icon, tone }: Partial<StatusPresentation> =
            (state && statusPresentation[state.status]) ?? {}
          const toneColor = tone ? `${tone}.main` : 'text.secondary'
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
                  ...monoMetaSx,
                  color: toneColor,
                  bgcolor: tone ? toneTint(tone, 20) : 'background.raised',
                  border: 2,
                  borderColor: tone ? toneColor : 'divider',
                  '& .MuiSvgIcon-root': { fontSize: '1rem' },
                }}
              >
                {icon ? <WorkshopIcon icon={icon} /> : index + 1}
              </Box>
              <SurfacePanel
                labelId={headingId}
                // A flame contour and halo mark the module in progress.
                sx={
                  current
                    ? {
                        borderColor: 'primary.main',
                        boxShadow: `0 0 20px -4px ${glow(35)}`,
                      }
                    : undefined
                }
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
                    <Typography variant="overline" sx={{ color: toneColor }}>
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
                  <LessonsBar
                    completed={state.completedLessons}
                    total={state.totalLessons}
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
              </SurfacePanel>
            </Box>
          )
        })}
      </Box>
    </Stack>
  )
}
