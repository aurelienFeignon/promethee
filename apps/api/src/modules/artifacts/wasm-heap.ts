/**
 * A ceiling on the WebAssembly memory of the thread that checks a mesh
 * (ADR 0006, T7). `WebAssembly.Memory.prototype.grow` refuses to pass
 * `heapBytes`, and the memory the module exports is found when it is
 * instantiated. A memory never shrinks: its size at the end is its peak.
 */
export function capWasmHeap(
  heapBytes: number,
  /** The namespace to patch: the thread's own `WebAssembly`. */
  wasm: typeof WebAssembly = WebAssembly,
) {
  let memory: WebAssembly.Memory | undefined
  const grow = wasm.Memory.prototype.grow
  wasm.Memory.prototype.grow = function (delta: number) {
    // The memory that grows is the one measured.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    memory = this
    if (this.buffer.byteLength + delta * 65536 > heapBytes)
      throw new RangeError('WebAssembly heap limit')
    return grow.call(this, delta)
  }
  const instantiate = wasm.instantiate
  wasm.instantiate = (async (...args: Parameters<typeof instantiate>) => {
    const result = (await instantiate(...args)) as
      WebAssembly.WebAssemblyInstantiatedSource | WebAssembly.Instance
    const instance: WebAssembly.Instance =
      result instanceof wasm.Instance ? result : result.instance
    memory = Object.values(instance.exports).find(
      (value) => value instanceof wasm.Memory,
    ) as WebAssembly.Memory | undefined
    return result
  }) as typeof instantiate
  const peak = () => memory?.buffer.byteLength ?? 0
  return {
    peak,
    /** Throws when the module already holds more than the ceiling. */
    assertWithin() {
      if (peak() > heapBytes) throw new RangeError('WebAssembly heap limit')
    },
  }
}
