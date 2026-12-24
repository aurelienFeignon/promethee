import { describe, expect, it } from 'vitest'
import { toolsManifestSchema } from './index'

const freecad = {
  id: 'freecad',
  name: 'FreeCAD',
  source: { type: 'github', repository: 'FreeCAD/FreeCAD' },
  validatedVersion: '26.3',
  validatedOn: '2026-12-20',
  courses: ['freecad'],
}

describe('toolsManifestSchema', () => {
  it('accepts validated, unvalidated and manually followed tools', () => {
    const manifest = {
      tools: [
        freecad,
        {
          ...freecad,
          id: 'orcaslicer',
          validatedVersion: null,
          validatedOn: null,
          note: 'À valider.',
        },
        {
          ...freecad,
          id: 'web-tool',
          source: { type: 'url', url: 'https://example.org/releases' },
          courses: [],
        },
      ],
    }

    expect(toolsManifestSchema.parse(manifest)).toEqual(manifest)
  })

  it.each([
    ['a version with a leading v', { validatedVersion: 'v26.3' }],
    ['a pre-release version', { validatedVersion: '26.3rc3' }],
    ['a version without its date', { validatedOn: null }],
    ['a date without its version', { validatedVersion: null }],
    ['a repeated course', { courses: ['freecad', 'freecad'] }],
    ['a malformed repository', { source: { type: 'github', repository: 'x' } }],
    [
      'a plain HTTP source',
      { source: { type: 'url', url: 'http://example.org' } },
    ],
    ['an unknown field', { latest: '27.0' }],
  ])('rejects %s', (_, change) => {
    expect(
      toolsManifestSchema.safeParse({ tools: [{ ...freecad, ...change }] })
        .success,
    ).toBe(false)
  })

  it('rejects an empty list and repeated ids', () => {
    expect(toolsManifestSchema.safeParse({ tools: [] }).success).toBe(false)
    expect(
      toolsManifestSchema.safeParse({ tools: [freecad, freecad] }).success,
    ).toBe(false)
  })
})
