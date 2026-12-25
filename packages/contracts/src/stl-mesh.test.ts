import { describe, expect, it, vi } from 'vitest'
import { checkStlMesh } from './stl-mesh'
import type { MeshKernel } from './stl-mesh'

class ManifoldError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

/** A kernel that records what it is given and answers as told. */
function kernel(answer: { min: number[]; max: number[] } | Error) {
  const meshes: { vertProperties: Float32Array; triVerts: Uint32Array }[] = []
  const deleted = vi.fn()
  const fake = {
    Mesh: class {
      constructor(options: {
        vertProperties: Float32Array
        triVerts: Uint32Array
      }) {
        meshes.push(options)
      }
    },
    Manifold: class {
      constructor() {
        if (answer instanceof Error) throw answer
      }
      boundingBox = () => answer as { min: number[]; max: number[] }
      numTri = () => 4
      delete = deleted
    },
    ManifoldError,
  }
  return { kernel: fake as unknown as MeshKernel, meshes, deleted }
}

/** A binary STL of `triangles`, each three corners. */
function stl(triangles: number[][][]) {
  const bytes = new Uint8Array(84 + triangles.length * 50)
  const view = new DataView(bytes.buffer)
  view.setUint32(80, triangles.length, true)
  triangles.forEach((corners, index) =>
    corners
      .flat()
      .forEach((value, axis) =>
        view.setFloat32(84 + index * 50 + 12 + axis * 4, value, true),
      ),
  )
  return bytes
}

const a = [0, 0, 0]
const b = [10, 0, 0]
const c = [0, 10, 0]
const d = [0, 0, 10]
const tetrahedron = [
  [a, c, b],
  [a, b, d],
  [a, d, c],
  [b, c, d],
]

describe('checkStlMesh', () => {
  it('merges corners of the same bits only, then measures the part', () => {
    const {
      kernel: fake,
      meshes,
      deleted,
    } = kernel({ min: [0, 0, 0], max: [10, 10, 10.004] })
    expect(checkStlMesh(fake, stl(tetrahedron))).toEqual({
      ok: true,
      triangles: 4,
      size: [10, 10, 10],
    })
    expect(meshes[0]!.vertProperties).toHaveLength(12)
    expect([...meshes[0]!.triVerts]).toEqual([
      0, 1, 2, 0, 2, 3, 0, 3, 1, 2, 1, 3,
    ])
    expect(deleted).toHaveBeenCalledOnce()
    // A crack of a float stays two vertices.
    const cracked = kernel({ min: [0, 0, 0], max: [1, 1, 1] })
    checkStlMesh(
      cracked.kernel,
      stl([
        [a, c, b],
        [[0, 0, 1e-6], b, d],
      ]),
    )
    expect(cracked.meshes[0]!.vertProperties).toHaveLength(15)
  })

  it('refuses a part larger than the plate', () => {
    const { kernel: fake, deleted } = kernel({
      min: [0, 0, 0],
      max: [256.01, 1, 1],
    })
    expect(checkStlMesh(fake, stl(tetrahedron))).toEqual({
      ok: false,
      code: 'OUT_OF_BED',
      size: [256.01, 1, 1],
    })
    expect(deleted).toHaveBeenCalledOnce()
  })

  it('tells the error of manifold-3d, and rethrows any other', () => {
    expect(
      checkStlMesh(
        kernel(new ManifoldError('NotManifold')).kernel,
        stl(tetrahedron),
      ),
    ).toEqual({ ok: false, code: 'NOT_MANIFOLD', reason: 'NotManifold' })
    expect(() =>
      checkStlMesh(kernel(new Error('out of memory')).kernel, stl(tetrahedron)),
    ).toThrow('out of memory')
  })

  it('refuses what is not a binary STL', () => {
    const { kernel: fake, meshes } = kernel({ min: [0, 0, 0], max: [1, 1, 1] })
    expect(checkStlMesh(fake, new Uint8Array(100))).toEqual({
      ok: false,
      code: 'INVALID_STL',
    })
    const short = stl(tetrahedron).slice(0, 84 + 3 * 50)
    expect(checkStlMesh(fake, short).ok).toBe(false)
    const nan = stl([[a, b, [Number.NaN, 0, 0]]])
    expect(checkStlMesh(fake, nan)).toEqual({ ok: false, code: 'INVALID_STL' })
    const huge = stl(tetrahedron)
    new DataView(huge.buffer).setUint32(80, 200_000, true)
    expect(checkStlMesh(fake, huge)).toEqual({
      ok: false,
      code: 'TOO_MANY_TRIANGLES',
    })
    expect(meshes).toHaveLength(0)
  })
})
