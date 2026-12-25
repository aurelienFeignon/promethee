import { parentPort, workerData } from 'node:worker_threads'
import Module from 'manifold-3d'
import { checkStlMesh } from '@promethee/contracts'
import type { MeshKernel } from '@promethee/contracts'
import { capWasmHeap } from './wasm-heap.js'

/**
 * Thread of one check of `manifold-3d` (ADR 0006, T7), started and ended
 * by `mesh-check.ts`. Its WebAssembly memory may not grow past
 * `heapBytes`: past it, the allocation fails and the check ends in error.
 */
const heap = capWasmHeap((workerData as { heapBytes: number }).heapBytes)

const kernel = await Module()
kernel.setup()
parentPort!.once('message', (stl: Uint8Array) => {
  // Told first: a timeout after it cut a check under way.
  parentPort!.postMessage({ began: true })
  try {
    heap.assertWithin()
    const result = checkStlMesh(kernel as unknown as MeshKernel, stl)
    parentPort!.postMessage({ result, peakBytes: heap.peak() })
  } catch {
    // Out of memory, or an abort of the module: the mesh is refused.
    parentPort!.postMessage({ result: null, peakBytes: heap.peak() })
  }
})
