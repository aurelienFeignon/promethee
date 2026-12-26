import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  RenderError,
  releaseRenderWorker,
  renderInWorker,
} from './renderClient'
import type { RenderWorker, WorkerAnswer } from './renderClient'

afterEach(() => {
  releaseRenderWorker()
  vi.useRealTimers()
})

/** A worker driven by the test. */
function worker() {
  const fake: RenderWorker & { sent: unknown[]; ended: boolean } = {
    onmessage: null,
    onerror: null,
    sent: [],
    ended: false,
    postMessage(message) {
      this.sent.push(message)
    },
    terminate() {
      this.ended = true
    },
  }
  const answer = (data: WorkerAnswer) =>
    fake.onmessage!(new MessageEvent('message', { data }))
  return { fake, answer, create: () => fake }
}

const request = { scad: 'cube(1);', defines: ['-D', 'wall=2'], fonts: [] }

describe('renderInWorker', () => {
  it('posts the request, and keeps the worker for the next render', async () => {
    const { fake, answer, create } = worker()
    const make = vi.fn(create)
    const pending = renderInWorker(request, { create: make })
    expect(fake.sent).toEqual([request])
    answer({ ok: true, result: { ok: false, messages: ['ERROR: x'] } })
    expect(await pending).toEqual({ ok: false, messages: ['ERROR: x'] })
    expect(fake.ended).toBe(false)
    const again = renderInWorker(request, { create: make })
    expect(fake.sent).toHaveLength(2)
    answer({ ok: true, result: { ok: false, messages: [] } })
    await again
    expect(make).toHaveBeenCalledOnce()
    // The page leaves: the worker ends.
    releaseRenderWorker()
    expect(fake.ended).toBe(true)
  })

  it('gives a second render at once a worker of its own, ended after', async () => {
    const first = worker()
    const second = worker()
    const one = renderInWorker(request, { create: first.create })
    const two = renderInWorker(request, { create: second.create })
    second.answer({ ok: true, result: { ok: false, messages: [] } })
    await two
    expect(second.fake.ended).toBe(true)
    first.answer({ ok: true, result: { ok: false, messages: [] } })
    await one
    expect(first.fake.ended).toBe(false)
  })

  it('fails when the build does not load or the worker breaks', async () => {
    const first = worker()
    const failed = renderInWorker(request, { create: first.create })
    first.answer({ ok: false })
    await expect(failed).rejects.toEqual(new RenderError('RENDER_FAILED'))
    expect(first.fake.ended).toBe(true)
    const second = worker()
    const broken = renderInWorker(request, { create: second.create })
    second.fake.onerror!(new Event('error') as ErrorEvent)
    await expect(broken).rejects.toMatchObject({ code: 'RENDER_FAILED' })
  })

  it('gives up a render too long, or when the page asks', async () => {
    vi.useFakeTimers()
    const slow = worker()
    const late = renderInWorker(request, { create: slow.create, timeoutMs: 50 })
    vi.advanceTimersByTime(50)
    await expect(late).rejects.toMatchObject({ code: 'RENDER_TIMEOUT' })
    expect(slow.fake.ended).toBe(true)
    const controller = new AbortController()
    const left = worker()
    const abandoned = renderInWorker(request, {
      create: left.create,
      signal: controller.signal,
    })
    controller.abort(new Error('left'))
    await expect(abandoned).rejects.toThrow('left')
    expect(left.fake.ended).toBe(true)
    const create = vi.fn()
    await expect(
      renderInWorker(request, { create, signal: controller.signal }),
    ).rejects.toThrow('left')
    expect(create).not.toHaveBeenCalled()
  })

  it('creates a module worker by default', async () => {
    const created: unknown[] = []
    vi.stubGlobal(
      'Worker',
      class {
        onmessage: ((event: MessageEvent) => void) | null = null
        onerror = null
        constructor(...args: unknown[]) {
          created.push(args)
        }
        postMessage() {
          this.onmessage!(new MessageEvent('message', { data: { ok: false } }))
        }
        terminate() {}
      },
    )
    await expect(renderInWorker(request)).rejects.toBeInstanceOf(RenderError)
    expect(created[0]).toEqual([expect.any(URL), { type: 'module' }])
    vi.unstubAllGlobals()
  })
})
