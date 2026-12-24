import type { ReactNode, Ref } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

const heroSize = { fontSize: 'clamp(2rem, 6vw, 3rem)', lineHeight: 1.17 }

// Same breakpoint as the h1 variant of the theme, which would win otherwise.
const heroSx = { ...heroSize, '@media (min-width: 1024px)': heroSize }

/**
 * Title of a page, as in the Stitch screens: optional monospace eyebrow,
 * level-1 title, summary, and an action aligned on the right that moves
 * under the title on small screens.
 */
export function PageHeading({
  title,
  summary,
  eyebrow,
  action,
  language,
  hero = false,
  headingRef,
}: {
  title: string
  summary?: string
  eyebrow?: string
  action?: ReactNode
  language?: string
  /** Welcome banners use the larger Stitch headline. */
  hero?: boolean
  /** Lets the page move the focus to its title, after a deletion say. */
  headingRef?: Ref<HTMLHeadingElement>
}) {
  return (
    <Stack
      component="header"
      direction={{ xs: 'column', sm: 'row' }}
      spacing={3}
      sx={{ alignItems: { sm: 'flex-end' }, justifyContent: 'space-between' }}
    >
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        {eyebrow && (
          <Typography variant="overline" component="p" color="primary.main">
            {eyebrow}
          </Typography>
        )}
        <Typography
          lang={language}
          component="h1"
          variant="h1"
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          sx={hero ? heroSx : undefined}
        >
          {title}
        </Typography>
        {summary && (
          <Typography lang={language} color="text.secondary">
            {summary}
          </Typography>
        )}
      </Stack>
      {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
    </Stack>
  )
}
