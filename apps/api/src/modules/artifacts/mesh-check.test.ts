import Module from 'manifold-3d'
import { describe, expect, it, vi } from 'vitest'
import { checkStlMesh, maxStlTriangles } from '@promethee/contracts'
import type { MeshKernel } from '@promethee/contracts'
import { binaryStl, cubeStl, cubesStl } from '../../test/stl'
import {
  createMeshChecker,
  maxQueuedChecks,
  meshCheckLimits,
} from './mesh-check'

// The checks of the API run real threads, some on 8 000 cubes.
vi.setConfig({ testTimeout: 60_000 })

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
      checker.check(bytes(cubeStl(20)), 'template'),
      checker.check(bytes(binaryStl([[0, 0, 0, 1, 0, 0, 0, 1, 0]])), 'slip'),
    ])
    expect(good).toEqual({ ok: true, triangles: 12, size: [20, 20, 20] })
    expect(bad).toEqual({
      ok: false,
      code: 'NOT_MANIFOLD',
      reason: 'NotManifold',
    })
    expect(logs).toEqual([
      expect.objectContaining({ purpose: 'template', ok: true, code: null }),
      expect.objectContaining({
        purpose: 'slip',
        ok: false,
        code: 'NOT_MANIFOLD',
      }),
    ])
  })

  it('refuses the mesh past its time or its WebAssembly heap', async () => {
    expect(
      await createMeshChecker({ ...meshCheckLimits, timeoutMs: 1 }).check(
        bytes(cubeStl(20)),
        'template',
      ),
    ).toEqual({ ok: false, code: 'CHECK_FAILED', reason: 'timeout' })
    expect(
      await createMeshChecker({ ...meshCheckLimits, heapBytes: 1 }).check(
        bytes(cubeStl(20)),
        'template',
      ),
    ).toEqual({ ok: false, code: 'CHECK_FAILED', reason: 'memory' })
    // A thread that dies on its own V8 heap refuses the mesh too.
    expect(
      await createMeshChecker({ ...meshCheckLimits, threadHeapMb: 4 }).check(
        bytes(cubeStl(20)),
        'template',
      ),
    ).toEqual({ ok: false, code: 'CHECK_FAILED', reason: 'memory' })
  })

  it('refuses a check past the depth of its queue, without starting it', async () => {
    const checker = createMeshChecker()
    const cube = bytes(cubeStl(20))
    const results = await Promise.all(
      Array.from({ length: maxQueuedChecks + 1 }, () =>
        checker.check(cube, 'template'),
      ),
    )
    expect(maxQueuedChecks).toBe(4)
    expect(results.filter((result) => result === 'busy')).toHaveLength(1)
    expect(results.at(-1)).toBe('busy')
    // Once the queue is empty, checks start again.
    expect(await checker.check(cube, 'template')).toMatchObject({ ok: true })
  })

  it('stops a heavy check at its heap ceiling, under real limits', async () => {
    // The module starts with 16 MiB: a cube fits, 8 000 cubes must grow.
    const limits = { ...meshCheckLimits, heapBytes: 16 * 1024 * 1024 }
    const logs: Record<string, unknown>[] = []
    const checker = createMeshChecker(limits, (details) => logs.push(details))
    expect(await checker.check(bytes(cubeStl(20)), 'template')).toMatchObject({
      ok: true,
    })
    expect(await checker.check(bytes(cubesStl(8000)), 'template')).toEqual({
      ok: false,
      code: 'CHECK_FAILED',
      reason: 'memory',
    })
    expect(logs[1]!.peakBytes).toBeLessThanOrEqual(limits.heapBytes)
  })

  it('cuts a check under way at its time, then checks the next one', async () => {
    // A small check measures the start of a thread on this machine.
    const logs: Record<string, unknown>[] = []
    await createMeshChecker(undefined, (details) => logs.push(details)).check(
      bytes(cubeStl(20)),
      'template',
    )
    const start = logs[0]!.ms as number
    // The heaviest file allowed: its check takes seconds past the start.
    const heavy = bytes(cubesStl(Math.floor(maxStlTriangles / 12)))
    const timeoutMs = Math.round(start * 1.5) + 250
    const cut: Record<string, unknown>[] = []
    const checker = createMeshChecker(
      { ...meshCheckLimits, timeoutMs },
      (details) => cut.push(details),
    )
    const [result, next] = await Promise.all([
      checker.check(heavy, 'template'),
      checker.check(bytes(cubeStl(20)), 'template'),
    ])
    expect(result).toEqual({
      ok: false,
      code: 'CHECK_FAILED',
      reason: 'timeout',
    })
    // The thread had begun the check: terminate() cut it under way.
    expect(cut[0]).toMatchObject({ code: 'CHECK_FAILED', began: true })
    expect(next).toMatchObject({ ok: true })
  })
})
