import { join } from 'node:path'
import { ensureOpenscad, openscadAsset } from './openscad/asset.js'

// Puts the pinned OpenSCAD build where the site serves it (ADR 0006, T7).
const directory =
  process.argv[2] ??
  join(
    import.meta.dirname,
    '../apps/web/public/openscad',
    openscadAsset.version,
  )
const result = await ensureOpenscad(directory)
console.log(`OpenSCAD ${openscadAsset.version}: ${result} (${directory})`)
