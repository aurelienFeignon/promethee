import { keyframes } from '@emotion/react'
import useMediaQuery from '@mui/material/useMediaQuery'

/**
 * Whether the learner asked the system for less motion. The player then
 * renders every screen without slides, springs or sparks.
 */
export function useReducedMotion() {
  return useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true })
}

/** New step entering from the side it comes from (`--slide-from`). */
export const slideIn = keyframes`
  from { opacity: 0; transform: translateX(var(--slide-from)); }
  to { opacity: 1; transform: none; }
`

/** Feedback sheet rising from the bottom edge. */
export const sheetIn = keyframes`
  from { transform: translateY(100%); }
  to { transform: none; }
`

/** Cubic curve that overshoots slightly, close to a soft spring. */
export const springEasing = 'cubic-bezier(0.34, 1.56, 0.64, 1)'

/** Flame growing then settling at its size. */
export const flamePop = keyframes`
  0% { transform: scale(0.4); }
  60% { transform: scale(1.15); }
  100% { transform: scale(1); }
`

/** Spark leaving the flame along its own angle (`--spark-angle`). */
export const sparkOut = keyframes`
  from {
    opacity: 1;
    transform: rotate(var(--spark-angle)) translateY(0) scale(1);
  }
  to {
    opacity: 0;
    transform: rotate(var(--spark-angle)) translateY(-72px) scale(0.3);
  }
`

/** The whole celebration ends within this delay, in milliseconds. */
export const celebrationDuration = 1200
