import { describe, expect, it } from 'vitest'
import { designTokens } from './index.js'

/** Relative luminance of a #rrggbb colour, as WCAG 2.2 defines it. */
function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contrast ratio of two colours, from 1 to 21. */
function contrast(a: string, b: string) {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => y - x,
  )
  return (light + 0.05) / (dark + 0.05)
}

const surfaces = ['canvas', 'panel', 'raised', 'inset'] as const
// Text colours of the app: body, muted, and the tones of titles, labels,
// pills and messages.
const inks = [
  'text',
  'muted',
  'primary',
  'secondary',
  'info',
  'success',
  'warning',
  'error',
] as const
type Colour = keyof (typeof designTokens)['dark']

/** Pairs of the palette and the ratio each must reach. */
const pairs: [Colour, Colour, number][] = [
  ...inks.flatMap((ink) =>
    surfaces.map((surface): [Colour, Colour, number] => [ink, surface, 4.5]),
  ),
  // Text of filled buttons, chips and badges.
  ['onPrimary', 'primary', 4.5],
  ['onPrimary', 'success', 4.5],
  // Boundary of the form fields.
  ...surfaces.map((surface): [Colour, Colour, number] => ['field', surface, 3]),
]

describe.each(['dark', 'light'] as const)('%s palette', (scheme) => {
  const palette = designTokens[scheme]
  it.each(pairs)('sets %s on %s at %d:1 at least', (ink, surface, ratio) => {
    expect(contrast(palette[ink], palette[surface])).toBeGreaterThanOrEqual(
      ratio,
    )
  })
})

it('measures as WCAG does', () => {
  expect(contrast('#000000', '#ffffff')).toBe(21)
  expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
})
