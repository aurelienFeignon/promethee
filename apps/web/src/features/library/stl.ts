export interface StlMesh {
  /** Three vertices of three coordinates per triangle. */
  positions: Float32Array
  /** One face normal repeated for each vertex, recomputed from the vertices. */
  normals: Float32Array
  triangles: number
  min: [number, number, number]
  max: [number, number, number]
}

const headerBytes = 84
const triangleBytes = 50

/**
 * Reads a binary STL file. The API already validates uploads, so this parser
 * only rejects a payload whose size does not match its triangle count.
 */
export function parseBinaryStl(buffer: ArrayBuffer): StlMesh | null {
  if (buffer.byteLength < headerBytes + triangleBytes) return null
  const view = new DataView(buffer)
  const triangles = view.getUint32(80, true)
  if (buffer.byteLength !== headerBytes + triangles * triangleBytes) return null
  const positions = new Float32Array(triangles * 9)
  const normals = new Float32Array(triangles * 9)
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (let triangle = 0; triangle < triangles; triangle += 1) {
    const offset = headerBytes + triangle * triangleBytes + 12
    const target = triangle * 9
    for (let value = 0; value < 9; value += 1) {
      const coordinate = view.getFloat32(offset + value * 4, true)
      if (!Number.isFinite(coordinate)) return null
      positions[target + value] = coordinate
      const axis = value % 3
      min[axis] = Math.min(min[axis], coordinate)
      max[axis] = Math.max(max[axis], coordinate)
    }
    const ux = positions[target + 3] - positions[target]
    const uy = positions[target + 4] - positions[target + 1]
    const uz = positions[target + 5] - positions[target + 2]
    const vx = positions[target + 6] - positions[target]
    const vy = positions[target + 7] - positions[target + 1]
    const vz = positions[target + 8] - positions[target + 2]
    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    const length = Math.hypot(nx, ny, nz)
    if (length > 0) {
      nx /= length
      ny /= length
      nz /= length
    }
    for (let vertex = 0; vertex < 3; vertex += 1) {
      normals[target + vertex * 3] = nx
      normals[target + vertex * 3 + 1] = ny
      normals[target + vertex * 3 + 2] = nz
    }
  }
  return { positions, normals, triangles, min, max }
}

export function stlDimensions({ min, max }: Pick<StlMesh, 'min' | 'max'>) {
  return min.map(
    (lower, axis) => Math.round((max[axis] - lower) * 10) / 10,
  ) as [number, number, number]
}
