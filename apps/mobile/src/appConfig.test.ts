import { designTokens } from '@promethee/design-tokens'
import config from '../app.json'

// Node globals and modules: the app's types only know React Native.
declare const __dirname: string
const { readFileSync } = jest.requireActual<{
  readFileSync(path: string): Uint8Array
}>('node:fs')
const { join } = jest.requireActual<{ join(...parts: string[]): string }>(
  'node:path',
)

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** Width and height of a PNG of the app, read from its IHDR chunk. */
function pngSize(asset: string) {
  const bytes = readFileSync(join(__dirname, '..', asset))
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

/** Weight class of a TrueType font of the app, read from its OS/2 table. */
function fontWeight(asset: string) {
  const bytes = readFileSync(join(__dirname, '..', asset))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // A static TrueType font, not a variable one nor a web font.
  expect(view.getUint32(0)).toBe(0x00010000)
  const tables = view.getUint16(4)
  const tags = Array.from({ length: tables }, (_, n) => {
    const at = 12 + n * 16
    return String.fromCharCode(...bytes.subarray(at, at + 4))
  })
  expect(tags).not.toContain('fvar')
  const os2 = 12 + tags.indexOf('OS/2') * 16
  return view.getUint16(view.getUint32(os2 + 8) + 4)
}

type FontPlugin = [
  'expo-font',
  {
    android: {
      fonts: {
        fontFamily: string
        fontDefinitions: { path: string; weight: number }[]
      }[]
    }
  },
]

describe('Expo configuration', () => {
  const { icon, android } = config.expo

  it.each([
    ['icon', icon],
    ['adaptive foreground', android.adaptiveIcon.foregroundImage],
    ['adaptive monochrome', android.adaptiveIcon.monochromeImage],
  ])('references an existing 1024 px PNG as %s', (_, asset) => {
    expect(pngSize(asset)).toEqual({ width: 1024, height: 1024 })
  })

  it('paints the adaptive icon with the brand flame', () => {
    expect(android.adaptiveIcon.backgroundColor).toBe(designTokens.dark.flame)
  })

  it('embeds the brand faces of the tokens, each file at its weight', () => {
    const [, options] = config.expo.plugins.find(
      (plugin) => plugin[0] === 'expo-font',
    ) as FontPlugin
    const families = options.android.fonts
    expect(families.map(({ fontFamily }) => fontFamily).sort()).toEqual(
      Object.values(designTokens.font).sort(),
    )
    for (const { fontDefinitions } of families)
      for (const { path, weight } of fontDefinitions)
        expect([path, fontWeight(path)]).toEqual([path, weight])
  })
})
