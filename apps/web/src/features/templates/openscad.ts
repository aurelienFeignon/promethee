import {
  checkStlMesh,
  maxOpenscadTextLength,
  openscadTextCharacters,
} from '@promethee/api-client'
import type { MeshCheck, MeshKernel } from '@promethee/api-client'

/**
 * Runs a reviewed template with the pinned OpenSCAD build (ADR 0006, T7),
 * then checks its STL with `manifold-3d`. Pure: the Web Worker passes the
 * build and the kernel it loaded, and the tests pass the same files in
 * Node. Only `-D` reaches OpenSCAD, never `-p` nor `-P`. A font the
 * sheet names is written to `/fonts`, which the build's fontconfig reads:
 * the build ships none, and a missing font stops the render.
 */

/** What the run needs of an instance of the Emscripten module. */
export interface OpenscadInstance {
  FS: {
    writeFile(path: string, data: string | Uint8Array): void
    readFile(path: string): Uint8Array
    mkdir(path: string): void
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
/**
 * `-D name=number` or `-D name="text"`, the only definitions a template
 * takes: a text of ASCII letters, digits and hyphens, nothing to escape.
 */
const definition = new RegExp(
  String.raw`^[a-z][a-z0-9_]{0,39}=(?:-?\d{1,4}(\.\d)?|"[${openscadTextCharacters}]{1,${maxOpenscadTextLength}}")$`,
)

/** Throws unless `defines` holds `-D name=number` or text pairs only. */
export function assertDefines(defines: readonly string[]) {
  if (defines.length % 2) throw new Error('Unpaired OpenSCAD arguments')
  for (let index = 0; index < defines.length; index += 2)
    if (defines[index] !== '-D' || !definition.test(defines[index + 1]!))
      throw new Error('Only -D name=value reaches OpenSCAD')
}

/** A font for the run: the name of its file and its bytes. */
export interface RenderFont {
  file: string
  data: Uint8Array
}
const fontFile = /^[A-Za-z0-9-]{1,60}\.ttf$/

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
  {
    fonts = [],
    now = () => performance.now(),
  }: { fonts?: readonly RenderFont[]; now?: () => number } = {},
): Promise<RenderResult> {
  assertDefines(defines)
  if (fonts.some(({ file }) => !fontFile.test(file)))
    throw new Error('Unexpected font file')
  const log: string[] = []
  // One instance per run: `callMain` runs once.
  const instance = await factory({
    noInitialRun: true,
    print: (line) => log.push(line),
    printErr: (line) => log.push(line),
  })
  instance.FS.writeFile(input, scad)
  if (fonts.length) {
    instance.FS.mkdir('/fonts')
    for (const { file, data } of fonts)
      instance.FS.writeFile(`/fonts/${file}`, data)
  }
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
