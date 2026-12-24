import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { Appearance, useColorScheme } from 'react-native'
import { designTokens } from '@promethee/design-tokens'
import { saveTheme } from './storage'
import type { ThemeMode } from './storage'

export type Palette = (typeof designTokens)['dark' | 'light']

/** Colours of the shared tokens for the system scheme, dark by default. */
export function usePalette(): Palette {
  return useColorScheme() === 'light' ? designTokens.light : designTokens.dark
}

export const { radius, touchSize } = designTokens
/** Spacing unit of the tokens, in density-independent pixels. */
export const space = (steps: number) => steps * designTokens.spacing
/** Monospace face of real code and technical drawings; Android names it so. */
export const monoFont = 'monospace'
/**
 * Labels, pills and badges: the system face with the slight tracking of
 * the « label » style of the mockups (0.02 to 0.04 em), until the brand
 * faces are bundled. Android's monospace reads as a typewriter.
 */
export const labelText = { letterSpacing: 0.4 } as const

/** Applies a colour scheme to the whole app: `system` follows the device. */
function applyTheme(mode: ThemeMode) {
  Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode)
}

/**
 * Colour scheme chosen in « Mon compte », as the site's theme preference.
 * `restore` applies the scheme kept at launch, `choose` applies and keeps
 * a new one.
 */
export function useThemeState() {
  const [mode, setMode] = useState<ThemeMode>('system')
  const restore = useCallback((next: ThemeMode) => {
    setMode(next)
    applyTheme(next)
  }, [])
  const choice = useMemo(
    () => ({
      mode,
      choose: (next: ThemeMode) => {
        restore(next)
        void saveTheme(next)
      },
    }),
    [mode, restore],
  )
  return { choice, restore }
}

type ThemeChoiceValue = ReturnType<typeof useThemeState>['choice']

/** The colour scheme chosen, and how to change it; set by the app root. */
export const ThemeChoice = createContext<ThemeChoiceValue | null>(null)

export function useThemeChoice() {
  const choice = useContext(ThemeChoice)
  if (!choice) throw new Error('useThemeChoice needs a ThemeChoice provider')
  return choice
}
