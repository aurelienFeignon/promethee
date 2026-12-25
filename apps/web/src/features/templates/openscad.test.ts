import { describe, expect, it, vi } from 'vitest'
import type { MeshKernel } from '@promethee/api-client'
import { assertDefines, renderTemplate } from './openscad'
import type { OpenscadFactory } from './openscad'

/** An OpenSCAD instance that logs `lines` and ends with `status`. */
function factory(lines: string[], status: number | Error): OpenscadFactory {
  return async ({ print, printErr }) => ({
    FS: {
      writeFile: vi.fn(),
      readFile: () => new Uint8Array(84),
    },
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
