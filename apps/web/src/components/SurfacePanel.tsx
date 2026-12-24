import Paper from '@mui/material/Paper'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactNode } from 'react'

/** Panel on the canvas: tinted step and soft shadow from the theme. */
export function SurfacePanel({
  children,
  labelId,
  sx,
}: {
  children: ReactNode
  labelId?: string
  /** Local adjustments, such as the halo of a current item. */
  sx?: SxProps<Theme>
}) {
  return (
    <Paper
      component={labelId ? 'section' : 'div'}
      aria-labelledby={labelId}
      sx={[{ p: { xs: 4, sm: 6 } }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {children}
    </Paper>
  )
}
