export const designTokens = {
  dark: {
    canvas: '#0b1326',
    // Stitch surface-container: cards and panels step up from the canvas.
    panel: '#171f33',
    // Stitch surface-container-high: insets, chips and hover inside a panel.
    raised: '#222a3d',
    // Stitch surface-container-lowest: recessed fields.
    inset: '#060e20',
    text: '#dae2fd',
    muted: '#e0c0b1',
    primary: '#ffb690',
    onPrimary: '#341100',
    flame: '#f97316',
    secondary: '#ffc640',
    info: '#7bd0ff',
    success: '#34d399',
    warning: '#ffc640',
    error: '#ffb4ab',
    outline: '#2d3449',
    // Stitch outline: boundary of form fields, 3:1 at least on every surface.
    field: '#a78b7d',
    shadow:
      '0 1px 2px rgba(0, 0, 0, 0.3), 0 10px 24px -8px rgba(0, 0, 0, 0.55)',
  },
  light: {
    canvas: '#f1f5f9',
    panel: '#ffffff',
    // Darker than the canvas: an inset stays visible on it as in a panel.
    raised: '#e8edf4',
    inset: '#f8fafc',
    text: '#0f172a',
    muted: '#475569',
    primary: '#9d4300',
    onPrimary: '#ffffff',
    flame: '#f97316',
    secondary: '#7b5600',
    info: '#005b80',
    success: '#087451',
    warning: '#805400',
    error: '#a02221',
    outline: '#d7dee9',
    field: '#64748b',
    shadow:
      '0 1px 2px rgba(15, 23, 42, 0.06), 0 8px 20px -8px rgba(15, 23, 42, 0.16)',
  },
  spacing: 4,
  // Controls 8 px, insets 12 px, panels and cards 16 px, chips as pills.
  radius: { base: 8, inset: 12, card: 16, pill: 999 },
  breakpoints: { xs: 0, sm: 600, md: 768, lg: 1024, xl: 1536 },
  font: { heading: 'Manrope', body: 'Inter', mono: 'JetBrains Mono' },
  touchSize: 48,
  workshop: { sidebar: 288, header: 64 },
  duration: 150,
} as const
