import Paper from '@mui/material/Paper'
import type { ReactNode } from 'react'

/** Panel on the canvas: tinted step and soft shadow from the theme. */
export function SurfacePanel({
  children,
  labelId,
}: {
  children: ReactNode
  labelId?: string
}) {
  return (
    <Paper
      component={labelId ? 'section' : 'div'}
      aria-labelledby={labelId}
      sx={{ p: { xs: 4, sm: 6 } }}
    >
      {children}
    </Paper>
  )
}
