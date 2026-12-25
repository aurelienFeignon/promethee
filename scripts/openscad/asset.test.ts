import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ensureOpenscad,
  fetchBytes,
  openscadAsset,
  sha256,
  unzip,
} from './asset'

/** A ZIP of `files`, deflated or stored, as `zip` writes them. */
function zip(files: Record<string, string>, method: 0 | 8 = 8, comment = '') {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const content = Buffer.from(text)
    const data = method === 8 ? deflateRawSync(content) : content
    const nameBytes = Buffer.from(name)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(method, 8)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(content.length, 22)
    local.writeUInt16LE(nameBytes.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(method, 10)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(content.length, 24)
    central.writeUInt16LE(nameBytes.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, nameBytes, data)
    centrals.push(central, nameBytes)
    offset += 30 + nameBytes.length + data.length
  }
  const directory = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(comment.length, 20)
  return Buffer.concat([...locals, directory, end, Buffer.from(comment)])
}

const files = { 'openscad.js': 'export default 1', 'openscad.wasm': 'wasm' }
const archive = zip(files)
const asset = {
  url: 'https://example.test/openscad.zip',
  sha256: sha256(archive),
  files: {
    'openscad.js': sha256(Buffer.from(files['openscad.js'])),
    'openscad.wasm': sha256(Buffer.from(files['openscad.wasm'])),
  },
  maxBytes: 1024,
}

let folder: string | undefined
const temporary = async () => (folder = await mkdtemp(join(tmpdir(), 'osc-')))
afterEach(async () => {
  vi.unstubAllGlobals()
  if (folder) await rm(folder, { recursive: true, force: true })
})

describe('the pinned OpenSCAD build', () => {
  it('pins the official web build of 2026.11-RC1', () => {
    expect(openscadAsset.url).toBe(
      'https://files.openscad.org/rc/OpenSCAD-2026.11-RC1-WebAssembly-web.zip',
    )
    expect(Object.keys(openscadAsset.files)).toEqual([
      'openscad.js',
      'openscad.wasm',
    ])
  })

  it('reads stored and deflated entries, and nothing else', () => {
    expect(unzip(archive).get('openscad.js')?.toString()).toBe(
      'export default 1',
    )
    expect(
      unzip(zip(files, 0, 'note'))
        .get('openscad.wasm')
        ?.toString(),
    ).toBe('wasm')
    expect(() => unzip(Buffer.from('nothing'))).toThrow('Not a ZIP')
    const corrupt = Buffer.from(archive)
    corrupt.writeUInt32LE(0, corrupt.lastIndexOf(Buffer.from('PK\x01\x02')))
    expect(() => unzip(corrupt)).toThrow('Corrupt ZIP directory')
    const other = zip(files)
    const central = other.indexOf(Buffer.from('PK\x01\x02'))
    other.writeUInt16LE(12, central + 10)
    expect(() => unzip(other)).toThrow('Unsupported ZIP method 12')
    const short = zip(files, 0)
    short.writeUInt32LE(99, short.indexOf(Buffer.from('PK\x01\x02')) + 24)
    expect(() => unzip(short)).toThrow('Corrupt ZIP entry openscad.js')
  })

  it('fetches, checks and unpacks the archive once', async () => {
    const directory = join(await temporary(), '2026.11-RC1')
    const download = vi.fn(async () => new Uint8Array(archive))
    expect(await ensureOpenscad(directory, { asset, download })).toBe('fetched')
    expect(download).toHaveBeenCalledWith(asset.url)
    expect(await readFile(join(directory, 'openscad.js'), 'utf8')).toBe(
      'export default 1',
    )
    expect(await readdir(folder!)).toEqual(['2026.11-RC1'])
    expect(await ensureOpenscad(directory, { asset, download })).toBe('present')
    expect(download).toHaveBeenCalledOnce()
    // A changed file is fetched again.
    await writeFile(join(directory, 'openscad.wasm'), 'changed')
    expect(await ensureOpenscad(directory, { asset, download })).toBe('fetched')
  })

  it('refuses an archive or a file that does not match its digest', async () => {
    const directory = join(await temporary(), 'build')
    const refused = (bytes: Buffer, pinned = asset) =>
      ensureOpenscad(directory, {
        asset: pinned,
        download: async () => new Uint8Array(bytes),
      })
    await expect(
      refused(zip({ ...files, 'openscad.js': 'evil' })),
    ).rejects.toThrow('pinned digest')
    await expect(refused(archive, { ...asset, maxBytes: 10 })).rejects.toThrow(
      'pinned digest',
    )
    const wrongFile = {
      ...asset,
      files: { ...asset.files, 'openscad.wasm': sha256(Buffer.from('other')) },
    }
    await expect(refused(archive, wrongFile)).rejects.toThrow(
      'openscad.wasm does not match',
    )
    const missing = { ...asset, files: { ...asset.files, 'extra.data': 'x' } }
    await expect(refused(archive, missing)).rejects.toThrow('extra.data')
    expect(await readdir(folder!)).not.toContain('build')
  })

  it('downloads with fetch and stops on an HTTP error', async () => {
    const fetch = vi.fn(async () => new Response(new Uint8Array([1, 2])))
    vi.stubGlobal('fetch', fetch)
    expect([...(await fetchBytes('https://example.test/a'))]).toEqual([1, 2])
    fetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
    await expect(fetchBytes('https://example.test/a')).rejects.toThrow('404')
  })
})
