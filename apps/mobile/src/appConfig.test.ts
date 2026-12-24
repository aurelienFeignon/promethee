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
})
