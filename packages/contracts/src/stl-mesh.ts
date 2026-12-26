import { z } from 'zod'
import { buildPlateMillimetres, maxStlTriangles } from './stl-templates.js'

/**
 * The two blocking checks of a rendered STL (ADR 0006, T7): a manifold
 * mesh, and a part that fits the build plate. The same function runs in
 * the browser and in the API, on `manifold-3d` 4.0.0 passed by its caller:
 * the contracts never load WebAssembly themselves. Walls, overhangs and the
 * footing stay questions for OrcaSlicer, never a verdict.
 */

/** What the check needs of `manifold-3d`: its mesh, its solid, its error. */
export interface MeshKernel {
  Mesh: new (options: {
    numProp: number
    vertProperties: Float32Array
    triVerts: Uint32Array
  }) => object
  Manifold: new (mesh: object) => {
    boundingBox(): { min: number[]; max: number[] }
    numTri(): number
    delete(): void
  }
  ManifoldError: new (...args: never[]) => Error & { code: string }
}

const sizeSchema = z.tuple([z.number(), z.number(), z.number()])

/**
 * The verdict of the two checks, in the browser and in the API. The API
 * keeps it on the file once known (T8): a file never changes.
 */
export const meshCheckSchema = z.union([
  z.object({
    ok: z.literal(true),
    triangles: z.number().int().positive(),
    /** Size along x, y and z, in millimetres. */
    size: sizeSchema,
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum(['INVALID_STL', 'TOO_MANY_TRIANGLES']),
  }),
  /** `manifold-3d` refused the mesh; `reason` is its error status. */
  z.object({
    ok: z.literal(false),
    code: z.literal('NOT_MANIFOLD'),
    reason: z.string().max(200),
  }),
  z.object({
    ok: z.literal(false),
    code: z.literal('OUT_OF_BED'),
    size: sizeSchema,
  }),
])
export type MeshCheck = z.infer<typeof meshCheckSchema>

/**
 * The API's check, past one of its bounds (time, memory) as well: that
 * one is no verdict on the file, and is never kept for long.
 */
export const serverMeshCheckSchema = z.union([
  meshCheckSchema,
  z.object({
    ok: z.literal(false),
    code: z.literal('CHECK_FAILED'),
    reason: z.enum(['timeout', 'memory']),
  }),
])
export type ServerMeshCheck = z.infer<typeof serverMeshCheckSchema>

const headerBytes = 84
const triangleBytes = 50

/**
 * Indexes the corners of a binary STL: a corner is the same vertex as
 * another only when its three coordinates are the same bits. No tolerance:
 * a crack stays open, and the check refuses it rather than repair it.
 */
function indexVertices(view: DataView, triangles: number) {
  const corners = triangles * 3
  // Open addressing on a power of two at least twice the corners.
  let capacity = 1
  while (capacity < corners * 2) capacity *= 2
  const slots = new Int32Array(capacity).fill(-1)
  const bits = new Uint32Array(corners * 3)
  const triVerts = new Uint32Array(corners)
  let count = 0
  for (let corner = 0; corner < corners; corner += 1) {
    const offset =
      headerBytes +
      Math.floor(corner / 3) * triangleBytes +
      12 +
      (corner % 3) * 12
    const x = view.getUint32(offset, true)
    const y = view.getUint32(offset + 4, true)
    const z = view.getUint32(offset + 8, true)
    let slot =
      (Math.imul(x, 73856093) ^
        Math.imul(y, 19349663) ^
        Math.imul(z, 83492791)) &
      (capacity - 1)
    for (;;) {
      const found = slots[slot]!
      if (found === -1) {
        slots[slot] = count
        bits[count * 3] = x
        bits[count * 3 + 1] = y
        bits[count * 3 + 2] = z
        triVerts[corner] = count
        count += 1
        break
      }
      if (
        bits[found * 3] === x &&
        bits[found * 3 + 1] === y &&
        bits[found * 3 + 2] === z
      ) {
        triVerts[corner] = found
        break
      }
      slot = (slot + 1) & (capacity - 1)
    }
  }
  const vertProperties = new Float32Array(bits.buffer, 0, count * 3).slice()
  return { vertProperties, triVerts }
}

/**
 * The triangles of a binary STL whose 84-byte header gives the exact size
 * and whose coordinates are all finite numbers; 0 for anything else.
 */
export function binaryStlTriangles(view: DataView) {
  if (view.byteLength < headerBytes + triangleBytes) return 0
  const triangles = view.getUint32(80, true)
  if (view.byteLength !== headerBytes + triangles * triangleBytes) return 0
  for (
    let offset = headerBytes;
    offset < view.byteLength;
    offset += triangleBytes
  )
    for (let value = 12; value < 48; value += 4)
      if (!Number.isFinite(view.getFloat32(offset + value, true))) return 0
  return triangles
}

/** Checks a binary STL with `kernel`; never repairs it. */
export function checkStlMesh(kernel: MeshKernel, stl: Uint8Array): MeshCheck {
  const view = new DataView(stl.buffer, stl.byteOffset, stl.byteLength)
  // Counted before any pass over the file.
  if (
    stl.byteLength >= headerBytes + triangleBytes &&
    view.getUint32(80, true) > maxStlTriangles
  )
    return { ok: false, code: 'TOO_MANY_TRIANGLES' }
  const triangles = binaryStlTriangles(view)
  if (!triangles) return { ok: false, code: 'INVALID_STL' }
  const mesh = new kernel.Mesh({
    numProp: 3,
    ...indexVertices(view, triangles),
  })
  let solid: InstanceType<MeshKernel['Manifold']> | undefined
  try {
    solid = new kernel.Manifold(mesh)
    const { min, max } = solid.boundingBox()
    const size = [0, 1, 2].map(
      (axis) => Math.round((max[axis]! - min[axis]!) * 100) / 100,
    ) as [number, number, number]
    if (size.some((length) => length > buildPlateMillimetres))
      return { ok: false, code: 'OUT_OF_BED', size }
    return { ok: true, triangles: solid.numTri(), size }
  } catch (error) {
    if (error instanceof kernel.ManifoldError)
      return { ok: false, code: 'NOT_MANIFOLD', reason: error.code }
    throw error
  } finally {
    solid?.delete()
  }
}
