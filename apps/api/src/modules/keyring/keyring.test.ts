import { randomBytes, randomUUID } from 'node:crypto'
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { KeyringFileError, readKeyringKey } from './key-file'
import { createSealer } from './sealing'
import {
  anthropicModelsUrl,
  createKeyVerifier,
  stubKeyVerifier,
} from './verifier'
import type { CheckLog } from './verifier'

/** An obviously fake key: no real key is ever used in the tests. */
const fakeKey = 'sk-ant-FAKE-test-key-0000000000000000'

let folder: string

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-kek-'))
})
afterAll(() => rm(folder, { recursive: true, force: true }))

async function keyFile(content: Buffer | string, mode = 0o400) {
  const path = join(folder, randomUUID())
  await writeFile(path, content)
  await chmod(path, mode)
  return path
}

describe('keyring file', () => {
  it('reads 32 raw bytes, or their base64 on one line', async () => {
    const key = randomBytes(32)
    expect(await readKeyringKey(await keyFile(key))).toEqual(key)
    expect(
      await readKeyringKey(await keyFile(`${key.toString('base64')}\n`, 0o600)),
    ).toEqual(key)
  })

  it.each([
    ['readable by the group', 0o440],
    ['readable by the others', 0o404],
    ['writable by the group', 0o620],
  ])('refuses a file %s', async (_name, mode) => {
    await expect(
      readKeyringKey(await keyFile(randomBytes(32), mode)),
    ).rejects.toThrow(/open to the group or the others/)
  })

  it.each([
    ['31 raw bytes', randomBytes(31)],
    ['33 raw bytes', randomBytes(33)],
    ['the base64 of 31 bytes', randomBytes(31).toString('base64')],
    ['a hexadecimal key', randomBytes(32).toString('hex')],
    ['an empty file', ''],
  ])('refuses %s', async (_name, content) => {
    await expect(readKeyringKey(await keyFile(content))).rejects.toThrow(
      KeyringFileError,
    )
  })

  it('refuses a missing file, a directory and a large file', async () => {
    await expect(readKeyringKey(join(folder, 'missing'))).rejects.toThrow(
      /unreadable/,
    )
    const directory = join(folder, 'directory')
    await mkdir(directory, { mode: 0o700 })
    await expect(readKeyringKey(directory)).rejects.toThrow(
      /not a regular file/,
    )
    await expect(
      readKeyringKey(await keyFile(randomBytes(4096))),
    ).rejects.toThrow(/wrong size/)
  })

  it('never quotes the key in its refusals', async () => {
    const content = randomBytes(31).toString('base64')
    const error = await readKeyringKey(await keyFile(content)).catch(
      (failure: unknown) => failure as Error,
    )
    expect(String(error)).not.toContain(content)
  })
})

describe('sealing', () => {
  const kek = randomBytes(32)
  const context = {
    id: randomUUID(),
    ownerId: randomUUID(),
    provider: 'ANTHROPIC',
  }

  it('opens what it sealed, with a new IV each time', () => {
    const sealer = createSealer(kek)
    const first = sealer.seal(context, fakeKey)
    const second = sealer.seal(context, fakeKey)
    expect(first.iv).toHaveLength(12)
    expect(first.tag).toHaveLength(16)
    expect(Buffer.from(first.iv)).not.toEqual(Buffer.from(second.iv))
    expect(Buffer.from(first.ciphertext).toString('latin1')).not.toContain(
      'sk-ant',
    )
    expect(sealer.open(context, first)).toBe(fakeKey)
    expect(sealer.open(context, second)).toBe(fakeKey)
  })

  // The AAD binds a sealed key to its credential, owner and provider.
  it.each([
    ['another owner', { ownerId: randomUUID() }],
    ['another provider', { provider: 'OPENAI' }],
    ['another credential', { id: randomUUID() }],
  ])('refuses to open a key for %s', (_name, change) => {
    const sealer = createSealer(kek)
    const sealed = sealer.seal(context, fakeKey)
    expect(() => sealer.open({ ...context, ...change }, sealed)).toThrow()
  })

  it('refuses another KEK, a changed byte and a malformed IV or tag', () => {
    const sealed = createSealer(kek).seal(context, fakeKey)
    expect(() => createSealer(randomBytes(32)).open(context, sealed)).toThrow()
    const ciphertext = new Uint8Array(sealed.ciphertext)
    ciphertext[0] = ciphertext[0]! ^ 1
    expect(() =>
      createSealer(kek).open(context, { ...sealed, ciphertext }),
    ).toThrow()
    expect(() =>
      createSealer(kek).open(context, { ...sealed, iv: new Uint8Array(16) }),
    ).toThrow('Malformed sealed key')
    expect(() =>
      createSealer(kek).open(context, { ...sealed, tag: new Uint8Array(8) }),
    ).toThrow('Malformed sealed key')
  })

  it('refuses a KEK of the wrong size', () => {
    expect(() => createSealer(randomBytes(16))).toThrow(/32 bytes/)
  })
})

describe('key verifier', () => {
  const answer = (status: number) =>
    vi.fn<typeof fetch>(async () => new Response('{}', { status }))
  const log = { warn: vi.fn<CheckLog['warn']>() }
  beforeEach(() => log.warn.mockReset())

  it('lists the models with the key, the version and a short delay', async () => {
    const fetch = answer(200)
    expect(await createKeyVerifier({ fetch })('ANTHROPIC', fakeKey, log)).toBe(
      'valid',
    )
    const [url, init] = fetch.mock.calls[0]!
    expect(url).toBe(anthropicModelsUrl)
    expect(init?.headers).toEqual({
      'x-api-key': fakeKey,
      'anthropic-version': '2023-06-01',
    })
    expect(init?.redirect).toBe('error')
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(log.warn).not.toHaveBeenCalled()
  })

  it.each([
    [401, 'refused'],
    [403, 'refused'],
    [429, 'unavailable'],
    [500, 'unavailable'],
    [529, 'unavailable'],
  ] as const)('reads %i as %s', async (status, check) => {
    expect(
      await createKeyVerifier({ fetch: answer(status) })(
        'ANTHROPIC',
        fakeKey,
        log,
      ),
    ).toBe(check)
  })

  it('tells why a key was not checked, without the key', async () => {
    await createKeyVerifier({ fetch: answer(529) })('ANTHROPIC', fakeKey, log)
    const offline = vi.fn<typeof fetch>(async () => {
      // The error of a failed request may quote the request.
      throw new TypeError(`fetch failed with x-api-key ${fakeKey}`)
    })
    expect(
      await createKeyVerifier({ fetch: offline })('ANTHROPIC', fakeKey, log),
    ).toBe('unavailable')
    const slow = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () =>
            reject(init.signal?.reason),
          ),
        ),
    )
    expect(
      await createKeyVerifier({ fetch: slow, timeoutMs: 10 })(
        'ANTHROPIC',
        fakeKey,
        log,
      ),
    ).toBe('unavailable')
    const thrown = vi.fn<typeof fetch>(async () => {
      throw fakeKey
    })
    await createKeyVerifier({ fetch: thrown })('ANTHROPIC', fakeKey, log)
    expect(log.warn.mock.calls).toEqual([
      [
        { provider: 'ANTHROPIC', cause: 'HTTP 529' },
        'Provider key not checked',
      ],
      [
        { provider: 'ANTHROPIC', cause: 'TypeError' },
        'Provider key not checked',
      ],
      [
        { provider: 'ANTHROPIC', cause: 'TimeoutError' },
        'Provider key not checked',
      ],
      [{ provider: 'ANTHROPIC', cause: 'unknown' }, 'Provider key not checked'],
    ])
    expect(JSON.stringify(log.warn.mock.calls)).not.toContain(fakeKey)
  })

  it('answers the end-to-end tests without leaving the machine', async () => {
    expect(await stubKeyVerifier('ANTHROPIC', fakeKey, log)).toBe('valid')
    expect(await stubKeyVerifier('ANTHROPIC', `${fakeKey}-refused`, log)).toBe(
      'refused',
    )
    expect(
      await stubKeyVerifier('ANTHROPIC', `${fakeKey}-unreachable`, log),
    ).toBe('unavailable')
  })
})
