import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { inflateRawSync } from 'node:zlib'

/**
 * The OpenSCAD build the site runs in its Web Worker (ADR 0006, T7): the
 * official `WebAssembly-web` build of 2026.11-RC1, pinned by its digest and
 * kept out of Git. The build and the CI fetch it; nothing else is trusted.
 * The digests were read from the release and from files.openscad.org/rc on
 * 25/12/2026, and the two archives were the same bytes.
 */
export const openscadAsset = {
  version: '2026.11-RC1',
  url: 'https://files.openscad.org/rc/OpenSCAD-2026.11-RC1-WebAssembly-web.zip',
  /** The `.sha256` published beside the archive. */
  sha256: 'fc9ffeed7e48dcd8aed3b0de89f93a7a1b375c22387b6dfeac8987aa73a8f387',
  /** The two files of the archive, as served to the worker. */
  files: {
    'openscad.js':
      '30908fca827b8673b368344a0bdab20eefc7468032df33741afbb3937822db34',
    'openscad.wasm':
      'aad48e8f8c7b7cd89d2f865e4a7691f38eb7f9c40fbbc2289d4f11c771467151',
  },
  /** The archive is 3.2 Mo: anything far bigger is not it. */
  maxBytes: 8 * 1024 * 1024,
} as const

/** A pinned archive: its address, its digest and those of its files. */
export interface PinnedArchive {
  url: string
  sha256: string
  files: Readonly<Record<string, string>>
  maxBytes: number
}

export const sha256 = (data: Uint8Array) =>
  createHash('sha256').update(data).digest('hex')

/**
 * The entries of a ZIP archive, read from its central directory: stored
 * or deflated, nothing else. Throws on any other shape.
 */
export function unzip(archive: Buffer): Map<string, Buffer> {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (end < 0) throw new Error('Not a ZIP archive')
  const count = archive.readUInt16LE(end + 10)
  let offset = archive.readUInt32LE(end + 16)
  const entries = new Map<string, Buffer>()
  for (let index = 0; index < count; index += 1) {
    if (archive.readUInt32LE(offset) !== 0x02014b50)
      throw new Error('Corrupt ZIP directory')
    const method = archive.readUInt16LE(offset + 10)
    const compressed = archive.readUInt32LE(offset + 20)
    const size = archive.readUInt32LE(offset + 24)
    const nameLength = archive.readUInt16LE(offset + 28)
    const extraLength = archive.readUInt16LE(offset + 30)
    const commentLength = archive.readUInt16LE(offset + 32)
    const local = archive.readUInt32LE(offset + 42)
    const name = archive.toString('utf8', offset + 46, offset + 46 + nameLength)
    const start =
      local +
      30 +
      archive.readUInt16LE(local + 26) +
      archive.readUInt16LE(local + 28)
    const data = archive.subarray(start, start + compressed)
    if (method !== 0 && method !== 8)
      throw new Error(`Unsupported ZIP method ${method}`)
    const content = method === 0 ? Buffer.from(data) : inflateRawSync(data)
    if (content.length !== size) throw new Error(`Corrupt ZIP entry ${name}`)
    entries.set(name, content)
    offset += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

async function verified(directory: string, asset: PinnedArchive) {
  for (const [name, digest] of Object.entries(asset.files)) {
    const content = await readFile(join(directory, name)).catch(() => null)
    if (!content || sha256(content) !== digest) return false
  }
  return true
}

/**
 * Puts the pinned build in `directory` (`<public>/openscad/<version>`):
 * nothing to do when both files are there with their digests; otherwise
 * the archive is downloaded, checked, unpacked and checked again, then
 * moved in place. Any mismatch stops the build.
 */
export async function ensureOpenscad(
  directory: string,
  {
    asset = openscadAsset,
    download = fetchBytes,
  }: {
    asset?: PinnedArchive
    download?: (url: string) => Promise<Uint8Array>
  } = {},
): Promise<'present' | 'fetched'> {
  if (await verified(directory, asset)) return 'present'
  const archive = Buffer.from(await download(asset.url))
  if (archive.length > asset.maxBytes || sha256(archive) !== asset.sha256)
    throw new Error('The OpenSCAD archive does not match its pinned digest')
  const entries = unzip(archive)
  const staging = `${directory}.partial`
  await rm(staging, { recursive: true, force: true })
  await mkdir(staging, { recursive: true })
  for (const [name, digest] of Object.entries(asset.files)) {
    const content = entries.get(name)
    if (!content || sha256(content) !== digest)
      throw new Error(`The OpenSCAD file ${name} does not match its digest`)
    await writeFile(join(staging, name), content)
  }
  await rm(directory, { recursive: true, force: true })
  await rename(staging, directory)
  return 'fetched'
}

export async function fetchBytes(url: string) {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok) throw new Error(`Download failed: ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}
