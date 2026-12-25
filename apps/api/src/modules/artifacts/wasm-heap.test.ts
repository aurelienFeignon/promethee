import { describe, expect, it } from 'vitest'
import { capWasmHeap } from './wasm-heap'

const page = 65536

/** A WebAssembly namespace of its own, whose memory grows by pages. */
function namespace() {
  class Memory {
    buffer = new ArrayBuffer(page)
    grow(delta: number) {
      const before = this.buffer.byteLength / page
      this.buffer = new ArrayBuffer(this.buffer.byteLength + delta * page)
      return before
    }
  }
  class Instance {
    exports: Record<string, unknown>
    constructor(exports: Record<string, unknown>) {
      this.exports = exports
    }
  }
  const exported = new Memory()
  const wasm = {
    Memory,
    Instance,
    instantiate: async (bytes: unknown) =>
      bytes === 'instance'
        ? new Instance({ memory: exported })
        : { module: {}, instance: new Instance({ memory: exported }) },
  }
  return { wasm: wasm as unknown as typeof WebAssembly, Memory, exported }
}

describe('capWasmHeap', () => {
  it('finds the memory at instantiation and measures its peak', async () => {
    const { wasm, exported } = namespace()
    const heap = capWasmHeap(4 * page, wasm)
    expect(heap.peak()).toBe(0)
    await wasm.instantiate('source' as never)
    expect(heap.peak()).toBe(page)
    await wasm.instantiate('instance' as never)
    exported.grow(2)
    expect(heap.peak()).toBe(3 * page)
    expect(() => heap.assertWithin()).not.toThrow()
  })

  it('refuses a growth past the ceiling, and a module already above it', async () => {
    const { wasm, Memory } = namespace()
    const heap = capWasmHeap(2 * page, wasm)
    const memory = new Memory()
    expect(memory.grow(1)).toBe(1)
    expect(() => memory.grow(1)).toThrow('WebAssembly heap limit')
    expect(heap.peak()).toBe(2 * page)
    const other = namespace().wasm
    const tiny = capWasmHeap(page / 2, other)
    expect(tiny.peak()).toBe(0)
    await other.instantiate('source' as never)
    expect(() => tiny.assertWithin()).toThrow('WebAssembly heap limit')
  })
})
