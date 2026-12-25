import { parentPort, workerData } from 'node:worker_threads'
import Module from 'manifold-3d'
import { checkStlMesh } from '@promethee/contracts'
import type { MeshKernel } from '@promethee/contracts'

/**
 * Thread of one check of `manifold-3d` (ADR 0006, T7), started and ended
 * by `mesh-check.ts`. Its WebAssembly memory may not grow past
 * `heapBytes`: past it, the allocation fails and the check ends in error.
 */
const { heapBytes } = workerData as { heapBytes: number }
let memory: WebAssembly.Memory | undefined
const grow = WebAssembly.Memory.prototype.grow
WebAssembly.Memory.prototype.grow = function (delta: number) {
  // The memory that grows is the one measured.
  // eslint-disable-next-line @typescript-eslint/no-this-alias
  memory = this
  if (this.buffer.byteLength + delta * 65536 > heapBytes)
    throw new RangeError('WebAssembly heap limit')
  return grow.call(this, delta)
}
// The module's own memory, found at its instantiation.
const instantiate = WebAssembly.instantiate
WebAssembly.instantiate = (async (...args: Parameters<typeof instantiate>) => {
  const result = (await instantiate(...args)) as
    WebAssembly.WebAssemblyInstantiatedSource | WebAssembly.Instance
  const instance: WebAssembly.Instance =
    result instanceof WebAssembly.Instance ? result : result.instance
  memory = Object.values(instance.exports).find(
    (value) => value instanceof WebAssembly.Memory,
  )
  return result
}) as typeof instantiate
// A WebAssembly memory never shrinks: its size at the end is its peak.
const peak = () => memory?.buffer.byteLength ?? 0

const kernel = await Module()
kernel.setup()
parentPort!.once('message', (stl: Uint8Array) => {
  try {
    if (peak() > heapBytes) throw new RangeError('WebAssembly heap limit')
    const result = checkStlMesh(kernel as unknown as MeshKernel, stl)
    parentPort!.postMessage({ result, peakBytes: peak() })
  } catch {
    // Out of memory, or an abort of the module: the mesh is refused.
    parentPort!.postMessage({ result: null, peakBytes: peak() })
  }
})
