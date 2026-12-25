/** A binary STL of `triangles`, each nine coordinates, normals left at 0. */
export function binaryStl(triangles: readonly (readonly number[])[]) {
  const buffer = Buffer.alloc(84 + triangles.length * 50)
  buffer.writeUInt32LE(triangles.length, 80)
  triangles.forEach((corners, index) =>
    corners.forEach((value, corner) =>
      buffer.writeFloatLE(value, 84 + index * 50 + 12 + corner * 4),
    ),
  )
  return buffer
}

/** A closed cube of side `size` from the origin, faces wound outwards. */
export function cubeStl(size: number) {
  const s = size
  const quads = [
    [
      [0, 0, 0],
      [0, s, 0],
      [s, s, 0],
      [s, 0, 0],
    ],
    [
      [0, 0, s],
      [s, 0, s],
      [s, s, s],
      [0, s, s],
    ],
    [
      [0, 0, 0],
      [s, 0, 0],
      [s, 0, s],
      [0, 0, s],
    ],
    [
      [0, s, 0],
      [0, s, s],
      [s, s, s],
      [s, s, 0],
    ],
    [
      [0, 0, 0],
      [0, 0, s],
      [0, s, s],
      [0, s, 0],
    ],
    [
      [s, 0, 0],
      [s, s, 0],
      [s, s, s],
      [s, 0, s],
    ],
  ]
  return binaryStl(
    quads.flatMap(([a, b, c, d]) => [
      [...a!, ...b!, ...c!],
      [...a!, ...c!, ...d!],
    ]),
  )
}
