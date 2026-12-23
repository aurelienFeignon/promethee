import { vi } from 'vitest'

/**
 * WebGL stand-in for jsdom: it keeps the real three.js scene, camera and
 * controls while recording what the viewer asks the renderer to do.
 * Register it with
 * `vi.mock('three', async (original) => ({ ...(await original()), WebGLRenderer: FakeRenderer }))`.
 */
export class FakeRenderer {
  static instances: FakeRenderer[] = []
  /** Makes the next constructions fail like a device without WebGL. */
  static unavailable = false

  readonly domElement = document.createElement('canvas')
  readonly setPixelRatio = vi.fn()
  readonly setSize = vi.fn()
  readonly render = vi.fn()
  readonly dispose = vi.fn()

  readonly options: unknown

  constructor(options: unknown) {
    if (FakeRenderer.unavailable) throw new Error('WebGL is not supported')
    this.options = options
    FakeRenderer.instances.push(this)
  }

  static reset() {
    FakeRenderer.instances = []
    FakeRenderer.unavailable = false
  }
}

/** ResizeObserver stand-in whose notifications the test triggers. */
export class FakeResizeObserver {
  static instances: FakeResizeObserver[] = []
  readonly observe = vi.fn()
  readonly unobserve = vi.fn()
  readonly disconnect = vi.fn()

  private readonly callback: () => void

  constructor(callback: () => void) {
    this.callback = callback
    FakeResizeObserver.instances.push(this)
  }

  notify() {
    this.callback()
  }
}
