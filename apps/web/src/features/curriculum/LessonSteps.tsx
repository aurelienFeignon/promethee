import { Box, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { SurfacePanel } from '../../components/SurfacePanel'
import { LessonSectionTitle, MetaLabel } from './LessonSectionTitle'
import type { Lesson } from './lessonNavigation'

type Step = Lesson['steps'][number]

const mono = `"${designTokens.font.mono}", ui-monospace, monospace`

/**
 * Numbered title and paragraphs of one step. Kept apart from the list so
 * that a step-by-step player can render a single step with the same look.
 */
export function LessonStepContent({
  step,
  number,
  locale,
  highlighted = false,
}: {
  step: Step
  /** 1-based position, shown as a badge; the list conveys it to readers. */
  number: number
  locale: string
  highlighted?: boolean
}) {
  return (
    <Stack spacing={2} lang={locale} sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={3} sx={{ alignItems: 'center' }}>
        <Box
          aria-hidden="true"
          sx={{
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            width: 32,
            height: 32,
            borderRadius: `${designTokens.radius.base}px`,
            fontFamily: mono,
            fontWeight: 700,
            bgcolor: highlighted ? 'primary.main' : 'background.paper',
            color: highlighted ? 'primary.contrastText' : 'text.primary',
            border: 1,
            borderColor: highlighted ? 'primary.main' : 'divider',
          }}
        >
          {number}
        </Box>
        <Typography component="h3" variant="h6" sx={{ minWidth: 0 }}>
          {step.title}
        </Typography>
      </Stack>
      {step.instruction.split('\n\n').map((paragraph, index) => (
        <Typography key={index} color="text.secondary">
          {paragraph}
        </Typography>
      ))}
    </Stack>
  )
}

/** Steps of the lesson as numbered tiles; the learner's bookmark is marked. */
export function LessonSteps({
  steps,
  locale,
  bookmarkedStep,
}: {
  steps: Step[]
  locale: string
  /** 1-based step saved as the reading bookmark, if any. */
  bookmarkedStep?: number
}) {
  const { t } = useTranslation('curriculum')
  return (
    <SurfacePanel labelId="lesson-steps">
      <Stack spacing={4}>
        <LessonSectionTitle
          id="lesson-steps"
          icon="steps"
          tone="secondary"
          aside={
            bookmarkedStep && (
              <MetaLabel>
                {t('bookmarkProgress', {
                  step: bookmarkedStep,
                  count: steps.length,
                })}
              </MetaLabel>
            )
          }
        >
          {t('steps')}
        </LessonSectionTitle>
        <Box
          component="ol"
          // Keeps the list semantics that Safari drops without list markers.
          role="list"
          sx={{
            listStyle: 'none',
            m: 0,
            p: 0,
            display: 'grid',
            gap: 3,
          }}
        >
          {steps.map((step, index) => {
            const number = index + 1
            const bookmarked = number === bookmarkedStep
            return (
              <Box
                component="li"
                key={index}
                id={`lesson-step-${number}`}
                tabIndex={-1}
                sx={{
                  display: 'grid',
                  gap: 2,
                  p: { xs: 3, sm: 4 },
                  border: 1,
                  borderColor: bookmarked ? 'primary.main' : 'divider',
                  borderRadius: `${designTokens.radius.base * 1.5}px`,
                  bgcolor: 'action.hover',
                  scrollMarginTop: designTokens.workshop.header + 16,
                }}
              >
                {bookmarked && (
                  <Box sx={{ justifySelf: 'start' }}>
                    <MetaLabel icon="bookmark" tone="primary">
                      {t('bookmarkedStep')}
                    </MetaLabel>
                  </Box>
                )}
                <LessonStepContent
                  step={step}
                  number={number}
                  locale={locale}
                  highlighted={bookmarked}
                />
              </Box>
            )
          })}
        </Box>
      </Stack>
    </SurfacePanel>
  )
}
