import { useColorScheme } from 'react-native'
import { designTokens } from '@promethee/design-tokens'

export type Palette = (typeof designTokens)['dark' | 'light']

/** Colours of the shared tokens for the system scheme, dark by default. */
export function usePalette(): Palette {
  return useColorScheme() === 'light' ? designTokens.light : designTokens.dark
}

export const { radius, touchSize } = designTokens
/** Spacing unit of the tokens, in density-independent pixels. */
export const space = (steps: number) => steps * designTokens.spacing
/** Monospace face of the technical labels; Android names it so. */
export const monoFont = 'monospace'
