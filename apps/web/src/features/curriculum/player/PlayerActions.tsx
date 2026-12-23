import type { ReactNode } from 'react'
import { Stack, type SxProps, type Theme } from '@mui/material'
import { designTokens } from '@promethee/design-tokens'

/** Large buttons of the player, above the 48 px touch target. */
export const playerButtonSx = {
  minHeight: designTokens.touchSize + 8,
  px: 5,
  borderRadius: `${designTokens.radius.card}px`,
  fontSize: '1.0625rem',
} as const

type Style = Exclude<SxProps<Theme>, ReadonlyArray<unknown>>

/**
 * Bottom bar of a player screen. It stays stuck to the bottom of the
 * viewport, so that « Continuer » is always within reach of the thumb.
 */
export function PlayerActions({
  children,
  sx = {},
}: {
  children: ReactNode
  sx?: Style
}) {
  return (
    <Stack
      direction="row"
      spacing={3}
      useFlexGap
      sx={[
        {
          position: 'sticky',
          bottom: 0,
          zIndex: 1,
          py: 3,
          pb: 'max(12px, env(safe-area-inset-bottom))',
          bgcolor: 'background.default',
        },
        sx,
      ]}
    >
      {children}
    </Stack>
  )
}
