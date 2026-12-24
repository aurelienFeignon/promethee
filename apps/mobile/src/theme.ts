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
/**
 * Brand faces of the site: Manrope for the titles, Inter for the text and
 * JetBrains Mono for the dimensions and technical values. The expo-font
 * plugin (app.json) embeds their static weights in the APK and registers
 * each family with its weights, so `fontWeight` picks the face. Without
 * them, as in Expo Go, Android draws the system face.
 */
export const fonts = designTokens.font
/**
 * Labels, pills and badges: the body face of `Text` with the slight
 * tracking of the « label » style of the mockups (0.02 to 0.04 em). The
 * site sets them in JetBrains Mono; the app keeps it for the dimensions,
 * as a mono label wraps sooner on a phone.
 */
export const labelText = { letterSpacing: 0.4 } as const
/** Dimensions of a drawing and technical values, such as a stock. */
export const monoText = { fontFamily: fonts.mono } as const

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
