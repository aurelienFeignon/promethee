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
 * Options of the queries read again when the app comes back to the
 * foreground: data shared by the whole workshop (projects, inventory,
 * materials), which other accounts change often, and the conversations of
 * the assistant, which another device may continue.
 */
export const foreground = { refetchOnWindowFocus: true } as const
