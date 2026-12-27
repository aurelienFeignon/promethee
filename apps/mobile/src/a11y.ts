import { useCallback, useEffect, useRef } from 'react'
import { AccessibilityInfo } from 'react-native'
import type { ViewRef } from './components/ui'

/**
 * Wait before moving the screen reader's focus: Android drops a focus sent
 * to a view laid out in the same frame.
 */
export const focusDelayMs = 100

/**
 * Moves the screen reader's focus to a view after `focusDelayMs`: a new
 * call replaces the one waiting, leaving the screen cancels it. The words
 * of the view are then read once, whole.
 */
export function useLaterFocus() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return useCallback((target: ViewRef) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(
      () => AccessibilityInfo.sendAccessibilityEvent(target, 'focus'),
      focusDelayMs,
    )
  }, [])
}
