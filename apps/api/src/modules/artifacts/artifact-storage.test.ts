import { randomUUID } from 'node:crypto'
import { chmod, readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, origin } from '../../test/harness'

let harness: Awaited<ReturnType<typeof createHarness>>
let cookie: string
let failNextCreate: ((id: string) => Promise<void>) | undefined
const directory = () => join(harness.folder, 'files')

function stl(triangles = 1) {
  const buffer = Buffer.alloc(84 + triangles * 50)
  buffer.writeUInt32LE(triangles, 80)
  return buffer
}

function upload(payload: Buffer, name: string | null = 'part.stl') {
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/artifacts',
    headers: {
      cookie,
      origin,
      'content-type': 'application/octet-stream',
      ...(name === null ? {} : { 'x-artifact-name': name }),
    },
    payload,
  })
}

const download = (id: string) =>
  harness.app.inject({
    url: `/api/v1/artifacts/${id}/download`,
    headers: { cookie },
  })

beforeAll(async () => {
  harness = await createHarness((database, folder) => ({
    artifacts: {
      directory: join(folder, 'files'),
      repository: {
        ...database.artifacts,
        create: (async (data) => {
          const fail = failNextCreate
          failNextCreate = undefined
          if (fail) await fail(data.id)
          return database.artifacts.create(data)
        }) as typeof database.artifacts.create,
      },
    },
  }))
  cookie = (await harness.signIn('LEARNER')).cookie
}, 60_000)

afterAll(() => harness?.close())

describe('artifact uploads', () => {
  it.each([
    ['a name over the header limit', 'a'.repeat(1437) + '.stl'],
    ['a malformed percent-encoding', '%E0%A4%A.stl'],
    ['a name without the STL extension', 'part.obj'],
  ])('rejects %s', async (_name, header) => {
    const response = await upload(stl(), header)
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: { code: 'INVALID_ARTIFACT' } })
  })

  it('rejects an upload without a name', async () => {
    const response = await upload(stl(), null)
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: { code: 'INVALID_ARTIFACT' } })
  })

  it.each([
    ['a file shorter than one triangle', Buffer.alloc(133)],
    [
      'a triangle count that does not match the size',
      (() => {
        const buffer = stl(2)
        buffer.writeUInt32LE(3, 80)
        return buffer
      })(),
    ],
    [
      'a non-finite coordinate',
      (() => {
        const buffer = stl(1)
        buffer.writeFloatLE(Number.NaN, 84 + 12)
        return buffer
      })(),
    ],
  ])('rejects %s as an invalid binary STL', async (_name, payload) => {
    const response = await upload(payload)
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: { code: 'INVALID_ARTIFACT' } })
  })

  it('removes the stored file when the metadata cannot be saved', async () => {
    const before = await readdir(directory()).catch(() => [])
    failNextCreate = async () => {
      throw new Error('database unavailable')
    }
    const response = await upload(stl())
    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } })
    expect(await readdir(directory())).toEqual(before)
  })

  it('still reports the failure when the cleanup fails', async () => {
    failNextCreate = async (id) => {
      await unlink(join(directory(), id))
      throw new Error('database unavailable')
    }
    const response = await upload(stl())
    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } })
  })
})

describe('artifact downloads', () => {
  it('returns 404 for an unknown artifact', async () => {
    const response = await download(randomUUID())
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })

  it('returns 404 when the stored file is missing', async () => {
    const { id } = (await upload(stl())).json<{ id: string }>()
    await unlink(join(directory(), id))
    const response = await download(id)
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })

  it.skipIf(process.getuid?.() === 0)(
    'reports other storage errors as internal errors',
    async () => {
      const { id } = (await upload(stl())).json<{ id: string }>()
      await chmod(join(directory(), id), 0)
      const response = await download(id)
      expect(response.statusCode).toBe(500)
      expect(response.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } })
    },
  )

  it('encodes reserved characters of the file name', async () => {
    const name = "plan (v2) l'*.stl"
    const created = await upload(stl(), encodeURIComponent(name))
    expect(created.statusCode).toBe(201)
    const response = await download(created.json<{ id: string }>().id)
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-disposition']).toBe(
      "attachment; filename*=UTF-8''plan%20%28v2%29%20l%27%2a.stl",
    )
    expect(response.rawPayload).toEqual(stl())
  })
})
