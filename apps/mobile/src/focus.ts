import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { AppStateStatus } from 'react-native'
import { focusManager } from '@tanstack/react-query'

/**
 * Tells TanStack Query when the app comes back to the foreground, as a
 * browser tab regaining focus. Only the queries with
 * `refetchOnWindowFocus`, such as a project board, are then read again.
 */
export function useAppFocus() {
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (status: AppStateStatus) => focusManager.setFocused(status === 'active'),
    )
    return () => subscription.remove()
  }, [])
}
