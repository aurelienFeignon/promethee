import { Worker } from 'node:worker_threads'
import type { MeshCheck } from '@promethee/contracts'

/**
 * The check of `manifold-3d` on the API (ADR 0006, T7), for an STL a
 * template rendered in the browser. The API never runs a `.scad`: it reads
 * the triangles it receives. Each check runs in a thread of its own, one
 * at a time, under three bounds: the triangles of a binary STL of 5 Mio
 * (`maxStlTriangles`, checked before any WebAssembly), `timeoutMs` of
 * computation, after which the thread is ended, and `heapBytes` of
 * WebAssembly memory.
 */
export interface MeshCheckLimits {
  timeoutMs: number
  heapBytes: number
  /** Old generation of the thread's V8 heap: the copy of the file, the index. */
  threadHeapMb: number
}

/** The bounds measured in T7 (ADR 0006, « Précisions de T7 »). */
export const meshCheckLimits: MeshCheckLimits = {
  timeoutMs: 10_000,
  heapBytes: 128 * 1024 * 1024,
  threadHeapMb: 128,
}

/** Past a bound, or when the module aborts: the mesh is refused. */
export type ServerMeshCheck =
  MeshCheck | { ok: false; code: 'CHECK_FAILED'; reason: 'timeout' | 'memory' }

export interface MeshChecker {
  check(stl: Uint8Array): Promise<ServerMeshCheck>
}

/** Under `tsx` (dev, tests) the thread loads the TypeScript source. */
const source = import.meta.url.endsWith('.ts')
const workerUrl = new URL(
  source ? './mesh-worker.ts' : './mesh-worker.js',
  import.meta.url,
)

export function createMeshChecker(
  limits: MeshCheckLimits = meshCheckLimits,
  log?: (details: Record<string, unknown>) => void,
): MeshChecker {
  // One check at a time: their memory never adds up.
  let queue: Promise<unknown> = Promise.resolve()
  const run = (stl: Uint8Array) =>
    new Promise<ServerMeshCheck>((resolve) => {
      const started = performance.now()
      const worker = new Worker(workerUrl, {
        workerData: { heapBytes: limits.heapBytes },
        execArgv: source ? [...process.execArgv, '--import', 'tsx'] : [],
        resourceLimits: { maxOldGenerationSizeMb: limits.threadHeapMb },
      })
      let settled = false
      const finish = (result: ServerMeshCheck, peakBytes = 0) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        void worker.terminate()
        log?.({
          ok: result.ok,
          code: result.ok ? null : result.code,
          ms: Math.round(performance.now() - started),
          peakBytes,
        })
        resolve(result)
      }
      const timer = setTimeout(
        () => finish({ ok: false, code: 'CHECK_FAILED', reason: 'timeout' }),
        limits.timeoutMs,
      )
      worker.once(
        'message',
        ({
          result,
          peakBytes,
        }: {
          result: MeshCheck | null
          peakBytes: number
        }) =>
          finish(
            result ?? { ok: false, code: 'CHECK_FAILED', reason: 'memory' },
            peakBytes,
          ),
      )
      // A thread that dies (its own heap limit) refuses the mesh too.
      worker.once('error', () =>
        finish({ ok: false, code: 'CHECK_FAILED', reason: 'memory' }),
      )
      worker.once('exit', () =>
        finish({ ok: false, code: 'CHECK_FAILED', reason: 'memory' }),
      )
      worker.postMessage(stl)
    })
  return {
    check(stl) {
      const next = queue.then(() => run(stl))
      queue = next.catch(() => undefined)
      return next
    },
  }
}
