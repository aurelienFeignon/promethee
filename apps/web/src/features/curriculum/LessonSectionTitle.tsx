import type { ReactNode, Ref } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { designTokens } from '@promethee/design-tokens'
import {
  WorkshopIcon,
  type WorkshopIconName,
} from '../../components/WorkshopIcon'
import { monoFontFamily } from '../../theme'

export type SectionTone = 'primary' | 'secondary' | 'info' | 'success'

/** Tinted square holding a section pictogram, as in the Stitch lesson. */
export function IconTile({
  icon,
  tone = 'info',
}: {
  icon: WorkshopIconName
  tone?: SectionTone
}) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        width: 36,
        height: 36,
        borderRadius: `${designTokens.radius.base}px`,
        color: `${tone}.main`,
        bgcolor: `color-mix(in srgb, var(--mui-palette-${tone}-main) 15%, transparent)`,
      }}
    >
      <WorkshopIcon icon={icon} />
    </Box>
  )
}

/** Heading of a lesson panel: pictogram, level-2 title and optional aside. */
export function LessonSectionTitle({
  id,
  icon,
  tone,
  children,
  aside,
  ref,
}: {
  id: string
  icon: WorkshopIconName
  tone?: SectionTone
  children: ReactNode
  aside?: ReactNode
  ref?: Ref<HTMLHeadingElement>
}) {
  return (
    <Stack
      direction="row"
      spacing={3}
      sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 2 }}
    >
      <IconTile icon={icon} tone={tone} />
      <Typography
        id={id}
        ref={ref}
        tabIndex={ref ? -1 : undefined}
        component="h2"
        variant="h5"
        sx={{ flex: '1 1 12rem', minWidth: 0 }}
      >
        {children}
      </Typography>
      {aside}
    </Stack>
  )
}

/** Small monospace label used for lesson metadata and section asides. */
export function MetaLabel({
  icon,
  tone,
  children,
}: {
  icon?: WorkshopIconName
  tone?: SectionTone
  children: ReactNode
}) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        px: 2.5,
        py: 1,
        borderRadius: 999,
        bgcolor: tone
          ? `color-mix(in srgb, var(--mui-palette-${tone}-main) 15%, transparent)`
          : 'action.hover',
        color: tone ? `${tone}.main` : 'text.primary',
        fontFamily: monoFontFamily,
        fontSize: '0.8125rem',
        fontWeight: 600,
        lineHeight: 1.4,
        '& .MuiSvgIcon-root': { fontSize: '1rem' },
      }}
    >
      {icon && <WorkshopIcon icon={icon} />}
      {children}
    </Box>
  )
}
