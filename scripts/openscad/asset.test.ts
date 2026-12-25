import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ensureOpenscad,
  fetchBytes,
  openscadAsset,
  openscadPublicDirectory,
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
  urls: ['https://example.test/openscad.zip', 'https://mirror.test/o.zip'],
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
  it('pins the official web build of 2026.11-RC1', async () => {
    expect(openscadAsset.urls).toEqual([
      'https://files.openscad.org/rc/OpenSCAD-2026.11-RC1-WebAssembly-web.zip',
      'https://github.com/openscad/openscad/releases/download/openscad-2026.11-RC1/OpenSCAD-2026.11-RC1-WebAssembly-web.zip',
    ])
    // The cache of the CI is keyed by the same digest.
    const ci = await readFile(
      join(import.meta.dirname, '../../.github/workflows/ci.yaml'),
      'utf8',
    )
    expect(ci).toContain(`key: openscad-${openscadAsset.sha256}`)
    expect(openscadPublicDirectory('/site/public')).toBe(
      '/site/public/openscad/2026.11-RC1',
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
    expect(download).toHaveBeenCalledWith(asset.urls[0], asset.maxBytes)
    expect(await readFile(join(directory, 'openscad.js'), 'utf8')).toBe(
      'export default 1',
    )
    expect(await readdir(folder!)).toEqual(['2026.11-RC1'])
    // Served to everyone, as `mkdir` would have made it.
    expect((await stat(directory)).mode & 0o777).toBe(0o755)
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
    expect(await readdir(folder!)).toEqual([])
  })

  it('tries each mirror three times before giving up', async () => {
    const directory = join(await temporary(), 'build')
    const download = vi.fn(async (url: string) => {
      if (url === asset.urls[0]) throw new Error('down')
      return new Uint8Array(archive)
    })
    expect(await ensureOpenscad(directory, { asset, download })).toBe('fetched')
    expect(download.mock.calls.map(([url]) => url)).toEqual([
      ...Array(3).fill(asset.urls[0]),
      asset.urls[1],
    ])
    const broken = vi.fn(async () => {
      throw new Error('offline')
    })
    await expect(
      ensureOpenscad(join(folder!, 'other'), { asset, download: broken }),
    ).rejects.toThrow('offline')
    expect(broken).toHaveBeenCalledTimes(6)
    // No half-made folder is left behind.
    expect(await readdir(folder!)).toEqual(['build'])
  })

  it('downloads with fetch, within its time and its size', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () => new Response(new Uint8Array([1, 2])),
    )
    vi.stubGlobal('fetch', fetch)
    expect([...(await fetchBytes('https://example.test/a', 2))]).toEqual([1, 2])
    expect(fetch.mock.calls[0]![1]!.signal).toBeInstanceOf(AbortSignal)
    await expect(fetchBytes('https://example.test/a', 1)).rejects.toThrow(
      'larger than its pin',
    )
    fetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
    await expect(fetchBytes('https://example.test/a', 2)).rejects.toThrow('404')
  })
})
