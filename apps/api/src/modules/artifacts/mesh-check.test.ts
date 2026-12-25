import Module from 'manifold-3d'
import { describe, expect, it } from 'vitest'
import { checkStlMesh, maxStlTriangles } from '@promethee/contracts'
import type { MeshKernel } from '@promethee/contracts'
import { binaryStl, cubeStl } from '../../test/stl'
import { createMeshChecker, meshCheckLimits } from './mesh-check'

const manifold = await Module()
manifold.setup()
const kernel = manifold as unknown as MeshKernel
const bytes = (buffer: Buffer) => new Uint8Array(buffer)

describe('checkStlMesh with manifold-3d 4.0.0', () => {
  it('accepts a closed solid and gives its size and triangles', () => {
    expect(checkStlMesh(kernel, bytes(cubeStl(20)))).toEqual({
      ok: true,
      triangles: 12,
      size: [20, 20, 20],
    })
  })

  it('refuses an open mesh without repairing it', () => {
    // The cube without its last face: an open box.
    const open = cubeStl(20).subarray(0, 84 + 10 * 50)
    open.writeUInt32LE(10, 80)
    expect(checkStlMesh(kernel, bytes(open))).toEqual({
      ok: false,
      code: 'NOT_MANIFOLD',
      reason: 'NotManifold',
    })
    // A crack of a micron is not closed for it either.
    const cracked = cubeStl(20)
    cracked.writeFloatLE(20.001, 84 + 12)
    expect(checkStlMesh(kernel, bytes(cracked))).toMatchObject({
      ok: false,
      code: 'NOT_MANIFOLD',
    })
  })

  it('refuses a part larger than the build plate', () => {
    expect(checkStlMesh(kernel, bytes(cubeStl(257)))).toEqual({
      ok: false,
      code: 'OUT_OF_BED',
      size: [257, 257, 257],
    })
    expect(checkStlMesh(kernel, bytes(cubeStl(256)))).toMatchObject({
      ok: true,
    })
  })

  it('refuses what is no binary STL, before any WebAssembly', () => {
    const tooMany = cubeStl(20)
    tooMany.writeUInt32LE(maxStlTriangles + 1, 80)
    const nan = cubeStl(20)
    nan.writeFloatLE(Number.NaN, 84 + 12)
    for (const [stl, code] of [
      [Buffer.from('solid ascii'), 'INVALID_STL'],
      [tooMany, 'TOO_MANY_TRIANGLES'],
      [cubeStl(20).subarray(0, 600), 'INVALID_STL'],
      [nan, 'INVALID_STL'],
    ] as const)
      expect(checkStlMesh(kernel, bytes(stl))).toEqual({ ok: false, code })
  })

  it('rethrows what is not a ManifoldError, and always frees the solid', () => {
    const deleted: string[] = []
    const failing: MeshKernel = {
      ...kernel,
      Manifold: class {
        boundingBox(): never {
          throw new TypeError('broken')
        }
        numTri() {
          return 0
        }
        delete() {
          deleted.push('solid')
        }
      },
    }
    expect(() => checkStlMesh(failing, bytes(cubeStl(20)))).toThrow('broken')
    expect(deleted).toEqual(['solid'])
  })
})

describe('the bounded check of the API', () => {
  it('checks in a thread, one at a time, and logs time and memory', async () => {
    const logs: Record<string, unknown>[] = []
    const checker = createMeshChecker(undefined, (details) =>
      logs.push(details),
    )
    const [good, bad] = await Promise.all([
      checker.check(bytes(cubeStl(20))),
      checker.check(bytes(binaryStl([[0, 0, 0, 1, 0, 0, 0, 1, 0]]))),
    ])
    expect(good).toEqual({ ok: true, triangles: 12, size: [20, 20, 20] })
    expect(bad).toEqual({
      ok: false,
      code: 'NOT_MANIFOLD',
      reason: 'NotManifold',
    })
    expect(logs).toEqual([
      expect.objectContaining({ ok: true, code: null }),
      expect.objectContaining({ ok: false, code: 'NOT_MANIFOLD' }),
    ])
  })

  it('refuses the mesh past its time or its WebAssembly heap', async () => {
    expect(
      await createMeshChecker({ ...meshCheckLimits, timeoutMs: 1 }).check(
        bytes(cubeStl(20)),
      ),
    ).toEqual({ ok: false, code: 'CHECK_FAILED', reason: 'timeout' })
    expect(
      await createMeshChecker({ ...meshCheckLimits, heapBytes: 1 }).check(
        bytes(cubeStl(20)),
      ),
    ).toEqual({ ok: false, code: 'CHECK_FAILED', reason: 'memory' })
    // A thread that dies on its own V8 heap refuses the mesh too.
    expect(
      await createMeshChecker({ ...meshCheckLimits, threadHeapMb: 4 }).check(
        bytes(cubeStl(20)),
      ),
    ).toEqual({ ok: false, code: 'CHECK_FAILED', reason: 'memory' })
  })
})
