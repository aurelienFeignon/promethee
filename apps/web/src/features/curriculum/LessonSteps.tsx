import type { Ref } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { SurfacePanel } from '../../components/SurfacePanel'
import { SectionTitle, MetaLabel } from '../../components/SectionTitle'
import type { Lesson } from './lessonNavigation'
import { monoFontFamily, raisedSx } from '../../theme'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { StepFigure } from './StepFigure'

type Step = Lesson['steps'][number]

/**
 * Numbered title, paragraphs and figure of one step. Kept apart from the list so
 * that a step-by-step player can render a single step with the same look.
 */
export function LessonStepContent({
  step,
  number,
  locale,
  highlighted = false,
  done = false,
  headingRef,
  headingLevel = 'h3',
}: {
  step: Step
  /** 1-based position, shown as a badge; the list conveys it to readers. */
  number: number
  locale: string
  highlighted?: boolean
  /** The learner went past this step: its badge becomes a check mark. */
  done?: boolean
  /** Makes the title focusable, for the player to move the focus to it. */
  headingRef?: Ref<HTMLHeadingElement>
  /** The list nests steps under its panel title; the player does not. */
  headingLevel?: 'h2' | 'h3'
}) {
  const tone = highlighted ? 'primary' : done ? 'success' : null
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
            fontFamily: monoFontFamily,
            fontWeight: 700,
            bgcolor: tone ? `${tone}.main` : 'background.paper',
            color: tone ? `${tone}.contrastText` : 'text.primary',
          }}
        >
          {done && !highlighted ? <WorkshopIcon icon="check" /> : number}
        </Box>
        <Typography
          component={headingLevel}
          variant="h6"
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          sx={{ minWidth: 0 }}
        >
          {step.title}
        </Typography>
      </Stack>
      {step.instruction.split('\n\n').map((paragraph, index) => (
        // Single line breaks inside a paragraph keep lists of « - » items readable.
        <Typography
          key={index}
          color="text.secondary"
          sx={{ whiteSpace: 'pre-line' }}
        >
          {paragraph}
        </Typography>
      ))}
      {step.figure && <StepFigure figure={step.figure} title={step.title} />}
    </Stack>
  )
}

/** Steps of the lesson as numbered tiles; the learner's bookmark is marked. */
export function LessonSteps({
  steps,
  locale,
  bookmarkedStep,
  doneSteps = 0,
}: {
  steps: Step[]
  locale: string
  /** 1-based step saved as the reading bookmark, if any. */
  bookmarkedStep?: number
  /** Number of leading steps the learner went past. */
  doneSteps?: number
}) {
  const { t } = useTranslation('curriculum')
  return (
    <SurfacePanel labelId="lesson-steps">
      <Stack spacing={4}>
        <SectionTitle
          id="lesson-steps"
          icon="steps"
          tone="secondary"
          aside={
            <>
              {doneSteps > 0 && (
                <MetaLabel icon="check" tone="success">
                  {t('stepsDone', { done: doneSteps, count: steps.length })}
                </MetaLabel>
              )}
              {bookmarkedStep && (
                <MetaLabel>
                  {t('bookmarkProgress', {
                    step: bookmarkedStep,
                    count: steps.length,
                  })}
                </MetaLabel>
              )}
            </>
          }
        >
          {t('steps')}
        </SectionTitle>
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
            const done = number <= doneSteps
            return (
              <Box
                component="li"
                key={index}
                id={`lesson-step-${number}`}
                tabIndex={-1}
                sx={{
                  display: 'grid',
                  gap: 2,
                  ...raisedSx,
                  p: { xs: 3, sm: 4 },
                  // The bookmark keeps a flame contour besides its label.
                  ...(bookmarked && { borderColor: 'primary.main' }),
                  scrollMarginTop: designTokens.workshop.header + 16,
                }}
              >
                {(bookmarked || done) && (
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
                    {bookmarked && (
                      <MetaLabel icon="bookmark" tone="primary">
                        {t('bookmarkedStep')}
                      </MetaLabel>
                    )}
                    {done && (
                      <MetaLabel icon="check" tone="success">
                        {t('stepDone')}
                      </MetaLabel>
                    )}
                  </Stack>
                )}
                <LessonStepContent
                  step={step}
                  number={number}
                  locale={locale}
                  highlighted={bookmarked}
                  done={done}
                />
              </Box>
            )
          })}
        </Box>
      </Stack>
    </SurfacePanel>
  )
}
