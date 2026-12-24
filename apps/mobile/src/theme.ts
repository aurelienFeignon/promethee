import { createContext, useContext } from 'react'
import { Appearance, useColorScheme } from 'react-native'
import { designTokens } from '@promethee/design-tokens'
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

/**
 * Applies the colour scheme chosen in « Mon compte » to the whole app, as
 * the site's theme preference: `system` follows the device again.
 */
export function applyTheme(mode: ThemeMode) {
  Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode)
}

/** The colour scheme chosen, and how to change it. */
export const ThemeChoice = createContext<{
  mode: ThemeMode
  choose: (mode: ThemeMode) => void
}>({ mode: 'system', choose: applyTheme })

export const useThemeChoice = () => useContext(ThemeChoice)
