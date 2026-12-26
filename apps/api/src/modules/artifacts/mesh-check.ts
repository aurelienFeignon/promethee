import { Worker } from 'node:worker_threads'
import type {
  ApiErrorCode,
  MeshCheck,
  ServerMeshCheck,
} from '@promethee/contracts'

export type { ServerMeshCheck } from '@promethee/contracts'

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

/**
 * The refusal of a mesh, by the reason of the check: a template's STL
 * (T7), a start recorded on a file that did not pass (T8).
 */
export function meshRefusal(check: Exclude<ServerMeshCheck, { ok: true }>): {
  code: ApiErrorCode
  params?: Record<string, string | number>
} {
  if (check.code === 'NOT_MANIFOLD')
    return { code: 'MESH_NOT_MANIFOLD', params: { reason: check.reason } }
  if (check.code === 'OUT_OF_BED') {
    const [x, y, z] = check.size
    return { code: 'MESH_OUT_OF_BED', params: { x, y, z } }
  }
  if (check.code === 'CHECK_FAILED')
    return { code: 'MESH_CHECK_FAILED', params: { reason: check.reason } }
  return { code: 'INVALID_ARTIFACT' }
}

/** What a check serves: a template's upload (T7), a print slip (T8). */
export type MeshCheckPurpose = 'template' | 'slip'

export interface MeshChecker {
  /** `busy` when `maxQueuedChecks` already wait or run: nothing starts. */
  /** `purpose` says in the log what the check serves. */
  check(
    stl: Uint8Array,
    purpose: MeshCheckPurpose,
  ): Promise<ServerMeshCheck | 'busy'>
}

/** Checks waiting or running at once; the next upload is refused (503). */
export const maxQueuedChecks = 4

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
  let queued = 0
  const run = (stl: Uint8Array, purpose: MeshCheckPurpose) =>
    new Promise<ServerMeshCheck>((resolve) => {
      const started = performance.now()
      const worker = new Worker(workerUrl, {
        workerData: { heapBytes: limits.heapBytes },
        execArgv: source ? [...process.execArgv, '--import', 'tsx'] : [],
        resourceLimits: { maxOldGenerationSizeMb: limits.threadHeapMb },
      })
      let settled = false
      // The thread loaded its kernel and began the check itself.
      let began = false
      const finish = async (result: ServerMeshCheck, peakBytes = 0) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        // The next check starts once this thread and its memory are gone.
        await worker.terminate()
        log?.({
          purpose,
          ok: result.ok,
          code: result.ok ? null : result.code,
          ms: Math.round(performance.now() - started),
          began,
          peakBytes,
        })
        resolve(result)
      }
      const timer = setTimeout(
        () =>
          void finish({ ok: false, code: 'CHECK_FAILED', reason: 'timeout' }),
        limits.timeoutMs,
      )
      worker.on(
        'message',
        (
          message:
            { began: true } | { result: MeshCheck | null; peakBytes: number },
        ) => {
          if ('began' in message) {
            began = true
            return
          }
          void finish(
            message.result ?? {
              ok: false,
              code: 'CHECK_FAILED',
              reason: 'memory',
            },
            message.peakBytes,
          )
        },
      )
      // A thread that dies (its own heap limit) refuses the mesh too.
      const died = () =>
        void finish({ ok: false, code: 'CHECK_FAILED', reason: 'memory' })
      worker.once('error', died)
      worker.once('exit', died)
      worker.postMessage(stl)
    })
  return {
    async check(stl, purpose) {
      if (queued >= maxQueuedChecks) return 'busy'
      queued += 1
      const next = queue.then(() => run(stl, purpose))
      queue = next.catch(() => undefined)
      try {
        return await next
      } finally {
        queued -= 1
      }
    },
  }
}
