import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { AppStateStatus } from 'react-native'
import { focusManager } from '@tanstack/react-query'

/**
 * Tells TanStack Query when the app comes back to the foreground, as a
 * browser tab regaining focus. Only the queries with
 * `refetchOnWindowFocus`, such as a project board, are then read again.
 * `onBackground` runs when the app leaves the screen, before Android may
 * end it.
 */
export function useAppFocus(onBackground: () => void) {
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (status: AppStateStatus) => {
        focusManager.setFocused(status === 'active')
        if (status === 'background') onBackground()
      },
    )
    return () => subscription.remove()
  }, [onBackground])
}

/**
 * Options of the queries of data shared by the whole workshop (projects,
 * inventory, materials): they change often, from other accounts, and are
 * read again when the app comes back to the foreground.
 */
export const shared = { refetchOnWindowFocus: true } as const
