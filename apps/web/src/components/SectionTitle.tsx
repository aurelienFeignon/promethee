import type { ReactNode, Ref } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { designTokens } from '@promethee/design-tokens'
import { WorkshopIcon, type WorkshopIconName } from './WorkshopIcon'
import { monoFontFamily, toneTint } from '../theme'

export type SectionTone = 'primary' | 'secondary' | 'info' | 'success'

/** Tinted square holding a section pictogram, as in the Stitch screens. */
export function IconTile({
  icon,
  tone = 'info',
  size = 36,
}: {
  icon: WorkshopIconName
  tone?: SectionTone
  size?: number
}) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: `${designTokens.radius.base}px`,
        color: `${tone}.main`,
        bgcolor: toneTint(tone, 15),
        '& .MuiSvgIcon-root': { fontSize: Math.round(size * 0.56) },
      }}
    >
      <WorkshopIcon icon={icon} />
    </Box>
  )
}

/** Heading of a panel: pictogram, title and optional aside. */
export function SectionTitle({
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

/** Small monospace label for metadata and section asides. */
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
        borderRadius: `${designTokens.radius.pill}px`,
        bgcolor: tone ? toneTint(tone, 15) : 'action.hover',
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
