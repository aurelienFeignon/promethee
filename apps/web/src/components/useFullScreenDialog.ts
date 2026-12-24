import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'

/** Dialogs take the whole screen below the `sm` breakpoint. */
export function useFullScreenDialog() {
  return useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'))
}
