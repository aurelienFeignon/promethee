import { join } from 'node:path'
import {
  ensureOpenscad,
  openscadAsset,
  openscadPublicDirectory,
} from './openscad/asset.js'

// Puts the pinned OpenSCAD build where the site serves it (ADR 0006, T7).
const directory =
  process.argv[2] ??
  openscadPublicDirectory(join(import.meta.dirname, '../apps/web/public'))
const result = await ensureOpenscad(directory)
console.log(`OpenSCAD ${openscadAsset.version}: ${result} (${directory})`)
