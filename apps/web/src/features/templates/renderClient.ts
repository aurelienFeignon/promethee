import type { RenderResult } from './openscad'

/**
 * The render of a template in its Web Worker (ADR 0006, T7): one worker
 * per render, ended when it answers, when it is too long or when the page
 * gives up. Nothing leaves the browser.
 */
export interface RenderRequest {
  scad: string
  /** `-D name=number` pairs, from `openscadDefines`. */
  defines: string[]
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
    const worker = create()
    const end = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      worker.terminate()
    }
    const fail = (error: unknown) => {
      end()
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
      end()
      resolve(data.result)
    }
    worker.onerror = () => fail(new RenderError('RENDER_FAILED'))
    worker.postMessage(request)
  })
}
