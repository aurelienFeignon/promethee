import { checkStlMesh } from '@promethee/api-client'
import type { MeshCheck, MeshKernel } from '@promethee/api-client'

/**
 * Runs a reviewed template with the pinned OpenSCAD build (ADR 0006, T7),
 * then checks its STL with `manifold-3d`. Pure: the Web Worker passes the
 * build and the kernel it loaded, and the tests pass the same files in
 * Node. Only `-D` reaches OpenSCAD, never `-p` nor `-P`.
 */

/** What the run needs of an instance of the Emscripten module. */
export interface OpenscadInstance {
  FS: {
    writeFile(path: string, data: string): void
    readFile(path: string): Uint8Array
  }
  callMain(args: string[]): number
}

export type OpenscadFactory = (options: {
  noInitialRun: true
  print: (line: string) => void
  printErr: (line: string) => void
}) => Promise<OpenscadInstance>

export type RenderResult =
  | {
      ok: true
      stl: Uint8Array
      check: MeshCheck
      /** Time OpenSCAD took, in milliseconds. */
      renderMs: number
    }
  /** OpenSCAD stopped: an `assert()`, an error or a warning. */
  | { ok: false; messages: string[] }

const input = '/template.scad'
const output = '/template.stl'
/** `-D name=number`, the only definition a template takes. */
const definition = /^[a-z][a-z0-9_]{0,39}=-?\d{1,4}(\.\d)?$/

/** Throws unless `defines` holds `-D name=number` pairs only. */
export function assertDefines(defines: readonly string[]) {
  if (defines.length % 2) throw new Error('Unpaired OpenSCAD arguments')
  for (let index = 0; index < defines.length; index += 2)
    if (defines[index] !== '-D' || !definition.test(defines[index + 1]!))
      throw new Error('Only -D name=number reaches OpenSCAD')
}

/**
 * The arguments of the run: binary STL, the Manifold backend, and every
 * warning stops the render, as an `assert()` does.
 */
export const openscadArguments = (defines: readonly string[]) => [
  input,
  '-o',
  output,
  '--export-format=binstl',
  '--backend=Manifold',
  '--hardwarnings',
  ...defines,
]

/** Lines of the log the child may read: the errors and the warnings. */
const shown = (line: string) => /^(ERROR|WARNING):/.test(line)

export async function renderTemplate(
  factory: OpenscadFactory,
  kernel: MeshKernel,
  scad: string,
  defines: readonly string[],
  now: () => number = () => performance.now(),
): Promise<RenderResult> {
  assertDefines(defines)
  const log: string[] = []
  // One instance per run: `callMain` runs once.
  const instance = await factory({
    noInitialRun: true,
    print: (line) => log.push(line),
    printErr: (line) => log.push(line),
  })
  instance.FS.writeFile(input, scad)
  const started = now()
  let status: number
  try {
    status = instance.callMain(openscadArguments(defines))
  } catch {
    status = -1
  }
  const renderMs = Math.round(now() - started)
  if (status !== 0) return { ok: false, messages: log.filter(shown) }
  const stl = instance.FS.readFile(output)
  return { ok: true, stl, check: checkStlMesh(kernel, stl), renderMs }
}
