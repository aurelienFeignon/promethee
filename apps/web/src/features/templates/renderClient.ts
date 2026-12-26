import type { RenderResult } from './openscad'

/**
 * The render of a template in its Web Worker (ADR 0006, T7). The worker is
 * kept from one render to the next, with OpenSCAD and `manifold-3d`
 * loaded; it is ended when a render is too long, fails or is given up, and
 * when the page leaves. Nothing leaves the browser.
 */
export interface RenderRequest {
  scad: string
  /** `-D name=value` pairs, from `openscadDefines`. */
  defines: string[]
  /** Font files the sheet names, served by the site (`templateFonts`). */
  fonts: string[]
}

/** The answer of the worker: its result, or a failure of the build. */
export type WorkerAnswer = { ok: true; result: RenderResult } | { ok: false }

/** What the render needs of a worker. */
export interface RenderWorker {
  onmessage: ((event: MessageEvent<WorkerAnswer>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
  postMessage(message: RenderRequest): void
  terminate(): void
}

export const createTemplateWorker = (): RenderWorker =>
  new Worker(new URL('./openscad.worker.ts', import.meta.url), {
    type: 'module',
  })

/** A render longer than this, on a modest computer, is given up. */
export const renderTimeoutMs = 60_000

/** Why a render gave no result. */
export class RenderError extends Error {
  readonly code: 'RENDER_FAILED' | 'RENDER_TIMEOUT'
  constructor(code: RenderError['code']) {
    super(code)
    this.code = code
  }
}

/** The worker kept between two renders, and whether it is rendering. */
let kept: { worker: RenderWorker; busy: boolean } | null = null

/** Ends the kept worker: the next render loads everything again. */
export function releaseRenderWorker() {
  kept?.worker.terminate()
  kept = null
}

export function renderInWorker(
  request: RenderRequest,
  {
    signal,
    timeoutMs = renderTimeoutMs,
    create = createTemplateWorker,
  }: {
    signal?: AbortSignal
    timeoutMs?: number
    create?: () => RenderWorker
  } = {},
): Promise<RenderResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    // One render at a time in the kept worker; another gets its own.
    const reused = kept && !kept.busy ? kept : null
    const own = reused ?? { worker: create(), busy: false }
    if (!kept) kept = own
    own.busy = true
    const { worker } = own
    const settle = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      worker.onmessage = null
      worker.onerror = null
      own.busy = false
    }
    const fail = (error: unknown) => {
      settle()
      // A worker that failed, or is still busy, is never used again.
      worker.terminate()
      if (kept === own) kept = null
      reject(error)
    }
    const abort = () => fail(signal!.reason)
    const timer = setTimeout(
      () => fail(new RenderError('RENDER_TIMEOUT')),
      timeoutMs,
    )
    signal?.addEventListener('abort', abort, { once: true })
    worker.onmessage = ({ data }) => {
      if (!data.ok) return fail(new RenderError('RENDER_FAILED'))
      settle()
      if (kept !== own) worker.terminate()
      resolve(data.result)
    }
    worker.onerror = () => fail(new RenderError('RENDER_FAILED'))
    worker.postMessage(request)
  })
}
