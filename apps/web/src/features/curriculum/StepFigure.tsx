import { useId, useMemo, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  useMediaQuery,
  type Theme,
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import type { Lesson } from './lessonNavigation'

type Figure = NonNullable<Lesson['steps'][number]['figure']>

/**
 * The SVG as an image source: an `<img>` never runs a script nor loads a
 * resource of its document, whatever the publication let through.
 */
export const figureSource = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/**
 * Light rounded backdrop: the schemas are drawn dark on white, readable on
 * both themes like a printed sheet.
 */
const sheetSx = {
  bgcolor: designTokens.light.panel,
  borderRadius: `${designTokens.radius.inset}px`,
  p: { xs: 2, sm: 3 },
} as const

function FigureImage({ source, alt }: { source: string; alt: string }) {
  return (
    <Box
      component="img"
      src={source}
      alt={alt}
      sx={{ display: 'block', width: '100%', height: 'auto' }}
    />
  )
}

/**
 * The figure of a step, under its text. A button opens it larger in a
 * dialog, to read its dimensions on a small screen.
 */
export function StepFigure({
  figure,
  title,
}: {
  figure: Figure
  /** Title of the step, which names the enlarged figure. */
  title: string
}) {
  const { t } = useTranslation(['curriculum', 'common'])
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const fullScreen = useMediaQuery((theme: Theme) =>
    theme.breakpoints.down('sm'),
  )
  const source = useMemo(() => figureSource(figure.svg), [figure.svg])
  return (
    <Box
      component="figure"
      sx={{ m: 0, display: 'grid', justifyItems: 'start', gap: 1 }}
    >
      <Box sx={{ ...sheetSx, width: '100%', maxWidth: 560 }}>
        <FigureImage source={source} alt={figure.alt} />
      </Box>
      <Button
        size="small"
        variant="text"
        aria-label={t('zoomFigureOf', { title })}
        onClick={() => setOpen(true)}
      >
        {t('zoomFigure')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullScreen={fullScreen}
        fullWidth
        maxWidth="lg"
        aria-labelledby={titleId}
      >
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent>
          <Box sx={sheetSx}>
            <FigureImage source={source} alt={figure.alt} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{t('common:close')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
