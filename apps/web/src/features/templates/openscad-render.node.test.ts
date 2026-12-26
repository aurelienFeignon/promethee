import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import Module from 'manifold-3d'
import { describe, expect, it } from 'vitest'
import {
  buildPlateMillimetres,
  defaultValues,
  openscadAssetPath,
  openscadDefines,
  templateIssues,
} from '@promethee/api-client'
import type {
  MeshKernel,
  TemplateSource,
  TemplateValues,
} from '@promethee/api-client'
import { stlTemplates } from './catalog'
import { renderTemplate } from './openscad'
import type { OpenscadFactory, RenderFont } from './openscad'

/**
 * The real render of the reviewed templates with the pinned OpenSCAD
 * 2026.11-RC1 `web` build, the one the Web Worker loads, and the check of
 * `manifold-3d` 4.0.0 (ADR 0006, T7).
 */
const asset = new URL(`../../../public${openscadAssetPath}`, import.meta.url)
const { default: OpenSCAD } = (await import(
  /* @vite-ignore */ new URL('openscad.js', asset).href
)) as { default: (options: object) => ReturnType<OpenscadFactory> }
const wasmBinary = await readFile(
  fileURLToPath(new URL('openscad.wasm', asset)),
)
const factory: OpenscadFactory = (options) =>
  OpenSCAD({ ...options, wasmBinary })
const manifold = await Module()
manifold.setup()
const kernel = manifold as unknown as MeshKernel
// The font the site serves to the keychain, as the Worker writes it.
const fonts: RenderFont[] = [
  {
    file: 'LiberationSans-Bold.ttf',
    data: await readFile(
      fileURLToPath(
        new URL(
          '../../../../../content/stl-templates/fonts/LiberationSans-Bold.ttf',
          import.meta.url,
        ),
      ),
    ),
  },
]
const fontsOf = (source: TemplateSource) => (source.openscad.font ? fonts : [])

/** The widest text a text parameter takes, and the shortest. */
const texts = { min: 'I', max: 'WWWW' } as const
const extremes = (source: TemplateSource, pick: 'min' | 'max') =>
  Object.fromEntries(
    source.parameters.map((p) => [
      p.name,
      p.type === 'string' ? texts[pick] : p[pick],
    ]),
  )

/** The defaults, each bound alone, then every bound together. */
function settings(source: TemplateSource) {
  const defaults = defaultValues(source)
  const cases: [string, TemplateValues][] = [['defaults', defaults]]
  for (const parameter of source.parameters)
    for (const bound of ['min', 'max'] as const) {
      const value =
        parameter.type === 'string' ? texts[bound] : parameter[bound]
      cases.push([
        `${parameter.name}=${value}`,
        { ...defaults, [parameter.name]: value },
      ])
    }
  cases.push(['all min', { ...defaults, ...extremes(source, 'min') }])
  cases.push(['all max', { ...defaults, ...extremes(source, 'max') }])
  return cases
}

const timings: string[] = []

describe.each(
  stlTemplates.map(({ source, scad }) => [source.slug, source, scad] as const),
)('template %s rendered by OpenSCAD 2026.11-RC1', (_slug, source, scad) => {
  it.each(settings(source))(
    'renders %s as a manifold that fits the plate, or refuses it before',
    async (_label, values) => {
      const issues = templateIssues(source, values, { adultConfirmed: true })
      if (issues.length) {
        // A rule the form refuses: the `.scad` refuses it the same way.
        expect(issues.map(({ code }) => code)).toEqual(['RULE'])
        const refused = await renderTemplate(
          factory,
          kernel,
          scad,
          openscadDefines({ ...source, constraints: [] }, values),
          undefined,
          fontsOf(source),
        )
        expect(refused.ok).toBe(false)
        return
      }
      const result = await renderTemplate(
        factory,
        kernel,
        scad,
        openscadDefines(source, values),
        undefined,
        fontsOf(source),
      )
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.check).toMatchObject({ ok: true })
      if (!result.check.ok) return
      for (const length of result.check.size)
        expect(length).toBeLessThanOrEqual(buildPlateMillimetres - 10)
      expect(result.stl.byteLength).toBeLessThan(5 * 1024 * 1024)
      timings.push(
        `${source.slug} ${_label}: ${result.renderMs} ms, ${result.check.triangles} triangles, ${result.stl.byteLength} o`,
      )
    },
  )
})

describe('the default parts', () => {
  it('match the sheets: the box and its lid, the stand and its slot', async () => {
    const [box, stand, keychain] = await Promise.all(
      stlTemplates.map(({ source, scad }) =>
        renderTemplate(
          factory,
          kernel,
          scad,
          openscadDefines(source, defaultValues(source)),
          undefined,
          fontsOf(source),
        ),
      ),
    )
    expect(box?.ok && box.check).toMatchObject({ size: [138, 44, 33] })
    expect(stand?.ok && stand.check).toMatchObject({ size: [74.69, 85.57, 70] })
    // « ABC », 10 mm: a plate of about 45 mm, 3 + 1 mm high.
    expect(keychain?.ok && keychain.check).toMatchObject({ ok: true })
    if (keychain?.ok && keychain.check.ok) {
      const [x, y, z] = keychain.check.size
      expect(x).toBeGreaterThan(40)
      expect(x).toBeLessThan(50)
      expect(y).toBeGreaterThan(10)
      expect(z).toBeCloseTo(4, 1)
    }
    console.info(timings.join('\n'))
  })

  it('stops the keychain without its font, and on a text it refuses', async () => {
    const { source, scad } = stlTemplates[2]!
    const defines = openscadDefines(source, defaultValues(source))
    // The build has no font: a missing one is a warning, which stops it.
    expect(await renderTemplate(factory, kernel, scad, defines)).toEqual({
      ok: false,
      messages: [expect.stringContaining("Can't get font Liberation Sans")],
    })
    // Past the form's check, the `.scad` still refuses the text.
    const refused = await renderTemplate(
      factory,
      kernel,
      scad,
      ['-D', 'label="--"'],
      undefined,
      fonts,
    )
    expect(refused).toEqual({
      ok: false,
      messages: [expect.stringContaining('Texte refusé')],
    })
  })

  it('stops on an assert() of the .scad, with its message', async () => {
    const { scad } = stlTemplates[0]!
    // Past the form's check, the `.scad` still refuses the value.
    const result = await renderTemplate(factory, kernel, scad, [
      '-D',
      'clearance=0',
    ])
    expect(result).toEqual({
      ok: false,
      messages: [expect.stringContaining('Jeu hors bornes : de 0,1 à 0,6 mm.')],
    })
  })
})
