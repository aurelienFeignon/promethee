import Module from 'manifold-3d'
import manifoldWasm from 'manifold-3d/manifold.wasm?url'
import { openscadAssetPath } from '@promethee/api-client'
import type { MeshKernel } from '@promethee/api-client'
import { renderTemplate } from './openscad'
import type { OpenscadFactory } from './openscad'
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

scope.onmessage = async ({ data }) => {
  try {
    const url = `${scope.location.origin}${openscadAssetPath}openscad.js`
    const { default: openscad } = (await import(/* @vite-ignore */ url)) as {
      default: OpenscadFactory
    }
    const manifold = await Module({ locateFile: () => manifoldWasm })
    manifold.setup()
    const result = await renderTemplate(
      openscad,
      manifold as unknown as MeshKernel,
      data.scad,
      data.defines,
    )
    scope.postMessage(
      { ok: true, result },
      result.ok ? [result.stl.buffer as ArrayBuffer] : [],
    )
  } catch {
    scope.postMessage({ ok: false })
  }
}
