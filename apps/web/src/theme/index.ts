import { createTheme } from '@mui/material/styles'
import { designTokens } from '@promethee/design-tokens'

function palette(colors: typeof designTokens.dark | typeof designTokens.light) {
  return {
    primary: {
      main: colors === designTokens.dark ? colors.flame : colors.primary,
      contrastText: colors.onPrimary,
    },
    secondary: { main: colors.secondary },
    background: { default: colors.canvas, paper: colors.panel },
    text: { primary: colors.text, secondary: colors.muted },
    divider: colors.outline,
    info: { main: colors.info },
    success: { main: colors.success },
    warning: { main: colors.warning },
    error: { main: colors.error },
  }
}

/** Technical labels: local JetBrains Mono, then the system monospace. */
export const monoFontFamily = `"${designTokens.font.mono} Variable", "${designTokens.font.mono}", ui-monospace, monospace`

/** A palette colour laid over the background at `percent` % opacity. */
export function toneTint(
  tone: 'primary' | 'secondary' | 'info' | 'success' | 'warning',
  percent: number,
) {
  return `color-mix(in srgb, var(--mui-palette-${tone}-main) ${percent}%, transparent)`
}

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: { palette: palette(designTokens.light) },
    dark: { palette: palette(designTokens.dark) },
  },
  shape: { borderRadius: designTokens.radius.base },
  spacing: designTokens.spacing,
  breakpoints: { values: designTokens.breakpoints },
  typography: {
    fontFamily: `"${designTokens.font.body} Variable", system-ui, sans-serif`,
    h5: {
      fontFamily: `"${designTokens.font.heading} Variable", system-ui, sans-serif`,
      fontWeight: 700,
    },
    h6: {
      fontFamily: `"${designTokens.font.heading} Variable", system-ui, sans-serif`,
      fontWeight: 700,
    },
    button: { textTransform: 'none', fontWeight: 700 },
    overline: {
      fontFamily: monoFontFamily,
      fontWeight: 600,
      letterSpacing: '0.08em',
    },
    h1: {
      fontFamily: `"${designTokens.font.heading} Variable", system-ui, sans-serif`,
      fontWeight: 800,
      fontSize: 'clamp(2rem, 6vw, 3rem)',
      lineHeight: 1.17,
    },
  },
  transitions: { duration: { shortest: designTokens.duration } },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':focus-visible': {
          outline: '2px solid currentColor',
          outlineOffset: 3,
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            transitionDuration: '0.01ms !important',
          },
        },
      },
    },
  },
})
