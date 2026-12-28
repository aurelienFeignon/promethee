import { createTheme, type Theme } from '@mui/material/styles'
import { designTokens } from '@promethee/design-tokens'

declare module '@mui/material/styles' {
  interface TypeBackground {
    /** Inset, chip or hover surface inside a panel. */
    raised: string
    /** Recessed surface of form fields. */
    inset: string
  }
}

type Colors = typeof designTokens.dark | typeof designTokens.light

function palette(colors: Colors) {
  return {
    primary: {
      main: colors === designTokens.dark ? colors.flame : colors.primary,
      contrastText: colors.onPrimary,
    },
    secondary: { main: colors.secondary },
    background: {
      default: colors.canvas,
      paper: colors.panel,
      raised: colors.raised,
      inset: colors.inset,
    },
    text: { primary: colors.text, secondary: colors.muted },
    divider: colors.outline,
    info: { main: colors.info },
    success: { main: colors.success },
    warning: { main: colors.warning },
    error: { main: colors.error },
  }
}

/** Running text: local Inter, then the system font. */
export const bodyFontFamily = `"${designTokens.font.body} Variable", system-ui, sans-serif`

const headingFontFamily = `"${designTokens.font.heading} Variable", system-ui, sans-serif`

/** Technical labels: local JetBrains Mono, then the system monospace. */
export const monoFontFamily = `"${designTokens.font.mono} Variable", "${designTokens.font.mono}", ui-monospace, monospace`

/** Monospace metadata line, as `font-label-md` in the Stitch exports. */
export const monoMetaSx = {
  fontFamily: monoFontFamily,
  fontSize: '0.8125rem',
  fontWeight: 600,
} as const

/** A palette colour laid over the background at `percent` % opacity. */
export function toneTint(
  tone: 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error',
  percent: number,
) {
  return `color-mix(in srgb, var(--mui-palette-${tone}-main) ${percent}%, transparent)`
}

/** Flame halo colour at `percent` % opacity, following the colour scheme. */
export function glow(percent: number) {
  return toneTint('primary', percent)
}

/**
 * Surfaces are told apart by tone and shadow, not by a contour. The
 * transparent border keeps their size and turns visible when the person asks
 * for more contrast or forces the system colours, which drop shadows.
 */
export const surfaceEdgeSx = {
  border: '1px solid transparent',
  '@media (prefers-contrast: more)': {
    borderColor: 'var(--mui-palette-text-secondary)',
  },
  '@media (forced-colors: active)': { borderColor: 'CanvasText' },
} as const

/**
 * Out of sight, still read by screen readers. Sizes are strings: `sx` turns
 * a number up to 1 into a percentage.
 */
export const visuallyHiddenSx = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const

/** Panel or card standing on the canvas: tinted step and soft shadow. */
function panelSurface(theme: Theme) {
  return {
    ...surfaceEdgeSx,
    backgroundColor: (theme.vars ?? theme).palette.background.paper,
    backgroundImage: 'none',
    boxShadow: designTokens.dark.shadow,
    ...theme.applyStyles('light', { boxShadow: designTokens.light.shadow }),
  }
}

/** Inset tile inside a panel: one step up, no shadow. */
export const raisedSx = {
  ...surfaceEdgeSx,
  bgcolor: 'background.raised',
  borderRadius: `${designTokens.radius.inset}px`,
} as const

const tones = [
  'primary',
  'secondary',
  'info',
  'success',
  'warning',
  'error',
] as const

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: { palette: palette(designTokens.light) },
    dark: { palette: palette(designTokens.dark) },
  },
  shape: { borderRadius: designTokens.radius.base },
  spacing: designTokens.spacing,
  breakpoints: { values: designTokens.breakpoints },
  // Stitch scale: headline-* in Manrope, body-* in Inter, label-* in mono.
  typography: {
    fontFamily: bodyFontFamily,
    h1: {
      fontFamily: headingFontFamily,
      fontWeight: 800,
      fontSize: '2rem',
      lineHeight: 1.25,
      letterSpacing: '-0.01em',
      '@media (min-width: 1024px)': { fontSize: '2.25rem', lineHeight: 1.22 },
    },
    h2: {
      fontFamily: headingFontFamily,
      fontWeight: 700,
      fontSize: '1.625rem',
      lineHeight: 1.3,
      '@media (min-width: 1024px)': { fontSize: '2.25rem', lineHeight: 1.22 },
    },
    h3: {
      fontFamily: headingFontFamily,
      fontWeight: 700,
      fontSize: '1.5rem',
      lineHeight: 1.33,
    },
    h4: {
      fontFamily: headingFontFamily,
      fontWeight: 600,
      fontSize: '1.25rem',
      lineHeight: 1.4,
    },
    h5: {
      fontFamily: headingFontFamily,
      fontWeight: 700,
      fontSize: '1.5rem',
      lineHeight: 1.33,
    },
    h6: {
      fontFamily: headingFontFamily,
      fontWeight: 700,
      fontSize: '1.25rem',
      lineHeight: 1.4,
    },
    subtitle1: {
      fontFamily: headingFontFamily,
      fontWeight: 700,
      fontSize: '1rem',
      lineHeight: 1.5,
    },
    subtitle2: {
      fontFamily: headingFontFamily,
      fontWeight: 700,
      fontSize: '0.875rem',
      lineHeight: 1.43,
    },
    body1: { fontSize: '1rem', lineHeight: 1.5 },
    body2: { fontSize: '0.875rem', lineHeight: 1.43 },
    caption: { fontSize: '0.75rem', lineHeight: 1.33 },
    button: {
      fontFamily: monoFontFamily,
      textTransform: 'none',
      fontWeight: 600,
      fontSize: '0.875rem',
      lineHeight: 1.43,
      letterSpacing: '0.02em',
    },
    overline: {
      fontFamily: monoFontFamily,
      fontWeight: 600,
      fontSize: '0.75rem',
      lineHeight: 1.6,
      letterSpacing: '0.08em',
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
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: designTokens.radius.card },
      },
      variants: [
        {
          props: { variant: 'elevation', elevation: 1 },
          style: ({ theme }) => panelSurface(theme),
        },
        {
          // Bordered papers follow the same rule as the others.
          props: { variant: 'outlined' },
          style: ({ theme }) => panelSurface(theme),
        },
      ],
    },
    MuiCard: {
      styleOverrides: { root: { borderRadius: designTokens.radius.card } },
    },
    MuiDialog: {
      styleOverrides: {
        paper: ({ theme }) => ({
          ...surfaceEdgeSx,
          backgroundImage: 'none',
          backgroundColor: theme.vars.palette.background.paper,
        }),
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: designTokens.touchSize,
          borderRadius: designTokens.radius.base,
          transitionProperty:
            'background-color, box-shadow, border-color, color, transform',
          '&:active': { transform: 'scale(0.98)' },
          '@media (prefers-reduced-motion: reduce)': {
            '&:active': { transform: 'none' },
          },
        },
        contained: {
          // Stitch: light top edge, flame halo on hover.
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.25)',
          '&:hover': {
            boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.25), 0 0 20px -4px ${glow(45)}`,
          },
        },
        sizeLarge: { minHeight: 56 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontFamily: monoFontFamily,
          fontWeight: 600,
          fontSize: '0.75rem',
          letterSpacing: '0.02em',
          borderRadius: designTokens.radius.pill,
          // A long label wraps: the pill grows with it.
          height: 'auto',
          minHeight: 32,
        },
        label: { whiteSpace: 'normal', paddingBlock: 4 },
      },
      variants: [
        {
          // Neutral chip: a raised tint, without contour.
          props: { variant: 'outlined', color: 'default' },
          style: ({ theme }) => ({
            ...surfaceEdgeSx,
            backgroundColor: theme.vars.palette.background.raised,
            color: theme.vars.palette.text.primary,
          }),
        },
        ...tones.map((tone) => ({
          // Coloured chip: its colour as text on a 15 % tint, as in Stitch.
          props: { color: tone },
          style: {
            ...surfaceEdgeSx,
            backgroundColor: toneTint(tone, 15),
            color: `var(--mui-palette-${tone}-main)`,
          },
        })),
      ],
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { height: 3, borderRadius: '3px 3px 0 0' },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: designTokens.touchSize,
          textTransform: 'none',
          fontFamily: monoFontFamily,
          fontWeight: 600,
          fontSize: '0.875rem',
          letterSpacing: '0.02em',
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        // Recessed field, as in Stitch. The contour stays: it identifies the
        // control with a 3:1 contrast at least.
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.background.inset,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: designTokens.dark.field,
            ...theme.applyStyles('light', {
              borderColor: designTokens.light.field,
            }),
          },
          '&:hover:not(.Mui-focused):not(.Mui-disabled):not(.Mui-error) .MuiOutlinedInput-notchedOutline':
            { borderColor: theme.vars.palette.text.primary },
        }),
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: designTokens.radius.inset },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        // The track shows on every surface, panel or inset tile.
        root: {
          height: 8,
          borderRadius: designTokens.radius.pill,
          backgroundColor:
            'color-mix(in srgb, var(--mui-palette-text-primary) 14%, transparent)',
        },
        bar: { borderRadius: designTokens.radius.pill },
      },
    },
  },
})
