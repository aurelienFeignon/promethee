import Module from 'manifold-3d'
import manifoldWasm from 'manifold-3d/manifold.wasm?url'
import { openscadAssetPath } from '@promethee/api-client'
import type { MeshKernel } from '@promethee/api-client'
import { templateFonts } from './fonts'
import { renderTemplate } from './openscad'
import type { OpenscadFactory, RenderFont } from './openscad'
import type { RenderRequest, WorkerAnswer } from './renderClient'

/**
 * The Web Worker of a template's render (ADR 0006, T7): the pinned,
 * self-hosted OpenSCAD build, then `manifold-3d`, both loaded here only.
 */
const scope = self as unknown as {
  location: Location
  onmessage: ((event: MessageEvent<RenderRequest>) => void) | null
  postMessage(message: WorkerAnswer, transfer?: Transferable[]): void
}

/** The Emscripten factory, which may be given a module compiled once. */
type Factory = (
  options: Parameters<OpenscadFactory>[0] & {
    instantiateWasm?: (
      imports: WebAssembly.Imports,
      receive: (instance: WebAssembly.Instance) => void,
    ) => object
  },
) => ReturnType<OpenscadFactory>

const base = `${scope.location.origin}${openscadAssetPath}`
// Loaded on the first render, kept for the next ones: the script, the
// compiled OpenSCAD module and the `manifold-3d` kernel.
let loaded: Promise<{ openscad: OpenscadFactory; kernel: MeshKernel }> | null =
  null
const load = async () => {
  const [{ default: factory }, compiled, manifold] = await Promise.all([
    import(/* @vite-ignore */ `${base}openscad.js`) as Promise<{
      default: Factory
    }>,
    WebAssembly.compileStreaming(fetch(`${base}openscad.wasm`)),
    Module({ locateFile: () => manifoldWasm }),
  ])
  manifold.setup()
  // Each render still gets its own instance: `callMain` runs once.
  const openscad: OpenscadFactory = (options) =>
    factory({
      ...options,
      instantiateWasm: (imports, receive) => {
        void WebAssembly.instantiate(compiled, imports).then(receive)
        return {}
      },
    })
  return { openscad, kernel: manifold as unknown as MeshKernel }
}

// The fonts the site serves, fetched once each: no other address.
const fonts = new Map<string, Promise<RenderFont>>()
const font = (file: string) => {
  const url = templateFonts[file]
  if (!url) return Promise.reject(new Error('Unknown font'))
  let loading = fonts.get(file)
  if (!loading) {
    loading = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error('Font unavailable')
        return response.arrayBuffer()
      })
      .then((buffer) => ({ file, data: new Uint8Array(buffer) }))
    loading.catch(() => fonts.delete(file))
    fonts.set(file, loading)
  }
  return loading
}

scope.onmessage = async ({ data }) => {
  try {
    loaded ??= load()
    const [{ openscad, kernel }, files] = await Promise.all([
      loaded.catch((error: unknown) => {
        loaded = null
        throw error
      }),
      Promise.all(data.fonts.map(font)),
    ])
    const result = await renderTemplate(
      openscad,
      kernel,
      data.scad,
      data.defines,
      undefined,
      files,
    )
    scope.postMessage(
      { ok: true, result },
      result.ok ? [result.stl.buffer as ArrayBuffer] : [],
    )
  } catch {
    scope.postMessage({ ok: false })
  }
}
