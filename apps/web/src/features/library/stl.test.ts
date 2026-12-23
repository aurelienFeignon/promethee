import { describe, expect, it } from 'vitest'
import { parseBinaryStl, stlDimensions } from './stl'

function stl(triangles: number[][]) {
  const buffer = new ArrayBuffer(84 + triangles.length * 50)
  const view = new DataView(buffer)
  view.setUint32(80, triangles.length, true)
  triangles.forEach((vertices, triangle) => {
    vertices.forEach((value, index) =>
      view.setFloat32(84 + triangle * 50 + 12 + index * 4, value, true),
    )
  })
  return buffer
}

describe('binary STL preview', () => {
  it('reads the vertices, recomputes face normals and measures the bounds', () => {
    const mesh = parseBinaryStl(stl([[0, 0, 0, 40, 0, 0, 0, 25, 5]]))
    expect(mesh?.triangles).toBe(1)
    expect([...(mesh?.positions ?? [])]).toEqual([0, 0, 0, 40, 0, 0, 0, 25, 5])
    const [nx, ny, nz] = mesh?.normals ?? []
    expect(nx).toBeCloseTo(0)
    expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1)
    expect(nz).toBeGreaterThan(0)
    expect(mesh && stlDimensions(mesh)).toEqual([40, 25, 5])
  })

  it('rejects truncated files and non-finite coordinates', () => {
    expect(
      parseBinaryStl(stl([[0, 0, 0, 1, 0, 0, 0, 1, 0]]).slice(0, 120)),
    ).toBe(null)
    expect(parseBinaryStl(stl([[0, 0, 0, NaN, 0, 0, 0, 1, 0]]))).toBe(null)
    expect(parseBinaryStl(new ArrayBuffer(10))).toBe(null)
  })
})
