/**
 * Draws the launcher icons of the app from the brand flame, the
 * `local_fire_department` symbol of Material Icons (Apache 2.0) that the
 * site shows in its brand tile. No dependency: the path is filled with
 * anti-aliasing and the PNG is written with node:zlib.
 *
 *   node apps/mobile/scripts/generate-icons.mjs
 *
 * Colors come from @promethee/design-tokens: `flame` for the tile and the
 * dark `onPrimary` for the glyph. The test of app.json checks them.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'

const FLAME_PATHS = [
  'm12 12.9-2.13 2.09c-.56.56-.87 1.29-.87 2.07C9 18.68 10.35 20 12 20s3-1.32 3-2.94c0-.78-.31-1.52-.87-2.07z',
  'm16 6-.44.55C14.38 8.02 12 7.19 12 5.3V2S4 6 4 13c0 2.92 1.56 5.47 3.89 6.86-.56-.79-.89-1.76-.89-2.8 0-1.32.52-2.56 1.47-3.5L12 10.1l3.53 3.47c.95.93 1.47 2.17 1.47 3.5 0 1.02-.31 1.96-.85 2.75 1.89-1.15 3.29-3.06 3.71-5.3.66-3.55-1.07-6.9-3.86-8.52',
]
// Bounding box of the glyph in its 24-unit grid.
const GLYPH = { x: 4, y: 2, width: 16, height: 18 }
const TILE = '#f97316'
const INK = '#341100'
const SIZE = 1024
const SUBROWS = 16

/** Flattens an SVG path (M L H V C S Z, absolute or relative) to polygons. */
function flatten(d) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g)
  const polygons = []
  let polygon = []
  let command = ''
  let x = 0
  let y = 0
  let control = null
  let index = 0
  const number = () => Number(tokens[index++])
  const cubic = (x1, y1, x2, y2, x3, y3) => {
    for (let step = 1; step <= 24; step++) {
      const t = step / 24
      const u = 1 - t
      polygon.push([
        u * u * u * x +
          3 * u * u * t * x1 +
          3 * u * t * t * x2 +
          t * t * t * x3,
        u * u * u * y +
          3 * u * u * t * y1 +
          3 * u * t * t * y2 +
          t * t * t * y3,
      ])
    }
    control = [x2, y2]
    x = x3
    y = y3
  }
  while (index < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[index])) command = tokens[index++]
    const relative = command === command.toLowerCase()
    const ox = relative ? x : 0
    const oy = relative ? y : 0
    switch (command.toUpperCase()) {
      case 'M':
        if (polygon.length) polygons.push(polygon)
        x = ox + number()
        y = oy + number()
        polygon = [[x, y]]
        // Further pairs are line-to commands.
        command = relative ? 'l' : 'L'
        control = null
        break
      case 'L':
        x = ox + number()
        y = oy + number()
        polygon.push([x, y])
        control = null
        break
      case 'H':
        x = ox + number()
        polygon.push([x, y])
        control = null
        break
      case 'V':
        y = oy + number()
        polygon.push([x, y])
        control = null
        break
      case 'C':
        cubic(
          ox + number(),
          oy + number(),
          ox + number(),
          oy + number(),
          ox + number(),
          oy + number(),
        )
        break
      case 'S': {
        const [cx, cy] = control
          ? [2 * x - control[0], 2 * y - control[1]]
          : [x, y]
        cubic(
          cx,
          cy,
          ox + number(),
          oy + number(),
          ox + number(),
          oy + number(),
        )
        break
      }
      case 'Z':
        if (polygon.length) polygons.push(polygon)
        ;[x, y] = polygon[0] ?? [x, y]
        polygon = []
        control = null
        break
      default:
        throw new Error(`Unsupported path command ${command}`)
    }
  }
  if (polygon.length) polygons.push(polygon)
  return polygons
}

/** Coverage (0..1) of each pixel by the polygons, nonzero fill rule. */
function rasterize(polygons, size) {
  const edges = []
  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i++) {
      const [x0, y0] = polygon[i]
      const [x1, y1] = polygon[(i + 1) % polygon.length]
      if (y0 !== y1) edges.push({ x0, y0, x1, y1 })
    }
  }
  const coverage = new Float32Array(size * size)
  for (let row = 0; row < size; row++) {
    for (let sub = 0; sub < SUBROWS; sub++) {
      const sy = row + (sub + 0.5) / SUBROWS
      const crossings = []
      for (const { x0, y0, x1, y1 } of edges) {
        if ((sy >= y0 && sy < y1) || (sy >= y1 && sy < y0)) {
          crossings.push({
            x: x0 + ((sy - y0) / (y1 - y0)) * (x1 - x0),
            winding: y1 > y0 ? 1 : -1,
          })
        }
      }
      crossings.sort((a, b) => a.x - b.x)
      let winding = 0
      for (let i = 0; i < crossings.length - 1; i++) {
        winding += crossings[i].winding
        if (winding === 0) continue
        // Exact horizontal coverage of the span [start, end).
        const start = Math.max(0, crossings[i].x)
        const end = Math.min(size, crossings[i + 1].x)
        for (let px = Math.floor(start); px < end; px++) {
          const covered = Math.min(end, px + 1) - Math.max(start, px)
          coverage[row * size + px] += covered / SUBROWS
        }
      }
    }
  }
  return coverage
}

function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

/** RGBA pixels: the glyph scaled to `glyphHeight`, centred, over `tile`. */
function draw({ glyphHeight, tile }) {
  const scale = glyphHeight / GLYPH.height
  const dx = (SIZE - GLYPH.width * scale) / 2 - GLYPH.x * scale
  const dy = (SIZE - GLYPH.height * scale) / 2 - GLYPH.y * scale
  const polygons = FLAME_PATHS.flatMap(flatten).map((polygon) =>
    polygon.map(([x, y]) => [x * scale + dx, y * scale + dy]),
  )
  const coverage = rasterize(polygons, SIZE)
  const ink = rgb(INK)
  const back = tile ? rgb(tile) : null
  const pixels = Buffer.alloc(SIZE * SIZE * 4)
  for (let i = 0; i < coverage.length; i++) {
    const alpha = Math.min(1, coverage[i])
    if (back) {
      for (let c = 0; c < 3; c++) {
        pixels[i * 4 + c] = Math.round(ink[c] * alpha + back[c] * (1 - alpha))
      }
      pixels[i * 4 + 3] = 255
    } else {
      pixels.set(ink, i * 4)
      pixels[i * 4 + 3] = Math.round(alpha * 255)
    }
  }
  return pixels
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function png(pixels) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(SIZE, 0)
  header.writeUInt32BE(SIZE, 4)
  header.set([8, 6, 0, 0, 0], 8) // 8-bit RGBA, no interlace
  const rows = Buffer.alloc((SIZE * 4 + 1) * SIZE)
  for (let row = 0; row < SIZE; row++) {
    // Filter byte 0, then the raw row.
    pixels.copy(
      rows,
      row * (SIZE * 4 + 1) + 1,
      row * SIZE * 4,
      (row + 1) * SIZE * 4,
    )
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets')
mkdirSync(assets, { recursive: true })
// Full-bleed tile: launchers and stores apply their own mask.
writeFileSync(
  join(assets, 'icon.png'),
  png(draw({ glyphHeight: 600, tile: TILE })),
)
// Adaptive foreground: the launcher shows the central 72 of 108 dp and may
// crop to the 66 dp safe circle (627 px here). The glyph's diagonal stays
// under 590 px, centred in it.
writeFileSync(
  join(assets, 'adaptive-icon.png'),
  png(draw({ glyphHeight: 440, tile: null })),
)
