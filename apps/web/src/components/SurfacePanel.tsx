import Paper from '@mui/material/Paper'
import type { ReactNode } from 'react'
import { designTokens } from '@promethee/design-tokens'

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
      variant="outlined"
      sx={{
        p: { xs: 4, sm: 6 },
        borderRadius: `${designTokens.radius.card}px`,
      }}
    >
      {children}
    </Paper>
  )
}
