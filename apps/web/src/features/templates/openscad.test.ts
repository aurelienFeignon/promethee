import { describe, expect, it, vi } from 'vitest'
import type { MeshKernel } from '@promethee/api-client'
import { assertDefines, renderTemplate } from './openscad'
import type { OpenscadFactory } from './openscad'

/** An OpenSCAD instance that logs `lines` and ends with `status`. */
function factory(
  lines: string[],
  status: number | Error,
  fs = { writeFile: vi.fn(), mkdir: vi.fn() },
): OpenscadFactory {
  return async ({ print, printErr }) => ({
    FS: { ...fs, readFile: () => new Uint8Array(84) },
    callMain() {
      lines.forEach((line, index) => (index % 2 ? printErr : print)(line))
      if (status instanceof Error) throw status
      return status
    },
  })
}
const kernel = {} as MeshKernel

describe('renderTemplate', () => {
  it('passes -D name=number pairs only', () => {
    expect(() =>
      assertDefines(['-D', 'wall=2', '-D', 'clearance=0.3']),
    ).not.toThrow()
    expect(() => assertDefines(['-D'])).toThrow('Unpaired')
    expect(() => assertDefines(['-p', 'preset.json'])).toThrow('Only -D')
    expect(() => assertDefines(['-D', '$fn=200'])).toThrow('Only -D')
    expect(() => assertDefines(['-D', 'wall=import("x")'])).toThrow('Only -D')
    expect(() => assertDefines(['-D', 'clearance=0.05'])).toThrow('Only -D')
  })

  it('passes a text between quotes, of ASCII letters, digits and hyphens', () => {
    expect(() => assertDefines(['-D', 'label="W-8m"'])).not.toThrow()
    for (const text of [
      'label=""',
      'label="A B"',
      'label="A\\"B"',
      'label="Éa"',
      'label="A");x("',
      'label=ABC',
      `label="${'A'.repeat(17)}"`,
    ])
      expect(() => assertDefines(['-D', text]), text).toThrow('Only -D')
  })

  it('writes the fonts to /fonts, and only font files', async () => {
    const fs = { writeFile: vi.fn(), mkdir: vi.fn() }
    const data = new Uint8Array([1, 2])
    await renderTemplate(
      factory([], 0, fs),
      kernel,
      'text("A");',
      [],
      () => 0,
      [{ file: 'LiberationSans-Bold.ttf', data }],
    )
    expect(fs.mkdir).toHaveBeenCalledWith('/fonts')
    expect(fs.writeFile).toHaveBeenCalledWith(
      '/fonts/LiberationSans-Bold.ttf',
      data,
    )
    // Without a font, no folder.
    const bare = { writeFile: vi.fn(), mkdir: vi.fn() }
    await renderTemplate(factory([], 0, bare), kernel, 'cube(1);', [])
    expect(bare.mkdir).not.toHaveBeenCalled()
    await expect(
      renderTemplate(factory([], 0), kernel, '', [], () => 0, [
        { file: '../etc/fonts.conf', data },
      ]),
    ).rejects.toThrow('Unexpected font file')
  })

  it('keeps the errors and the warnings of a refused run', async () => {
    expect(
      await renderTemplate(
        factory(['Compiling…', 'WARNING: x', 'ERROR: Assertion failed'], 1),
        kernel,
        'cube(1);',
        [],
      ),
    ).toEqual({
      ok: false,
      messages: ['WARNING: x', 'ERROR: Assertion failed'],
    })
    // An abort of the module refuses the run as well.
    expect(
      await renderTemplate(
        factory(['ERROR: abort'], new Error('RuntimeError')),
        kernel,
        '',
        [],
      ),
    ).toEqual({ ok: false, messages: ['ERROR: abort'] })
  })

  it('checks the STL it wrote, and times the run', async () => {
    const times = [10, 52]
    const result = await renderTemplate(
      factory([], 0),
      kernel,
      'cube(1);',
      ['-D', 'wall=2'],
      () => times.shift()!,
    )
    expect(result).toEqual({
      ok: true,
      stl: new Uint8Array(84),
      check: { ok: false, code: 'INVALID_STL' },
      renderMs: 42,
    })
  })
})
