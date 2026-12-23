import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { maxArtifactBytes } from '@promethee/contracts'
import { expect, it } from 'vitest'
import { createHarness, origin } from '../../test/harness'

it('validates uploads and shares STL downloads only within the authenticated workshop', async () => {
  const harness = await createHarness((database, folder) => ({
    artifacts: {
      directory: join(folder, 'files'),
      repository: database.artifacts,
    },
  }))
  const { app } = harness
  const directory = join(harness.folder, 'files')
  try {
    const learner = (await harness.signIn('LEARNER')).cookie
    const admin = (await harness.signIn('ADMIN')).cookie
    const endpoint = '/api/v1/artifacts'
    const get = (path: string, cookie?: string) =>
      app.inject({ url: path, headers: cookie ? { cookie } : {} })
    const stl = Buffer.alloc(134)
    stl.writeUInt32LE(1, 80)
    stl.writeFloatLE(1, 92)
    stl.writeFloatLE(20, 108)
    stl.writeFloatLE(10, 124)
    const upload = (
      filename: string,
      payload = stl,
      requestOrigin = origin,
      cookie = learner,
    ) =>
      app.inject({
        method: 'POST',
        url: endpoint,
        headers: {
          cookie,
          origin: requestOrigin,
          'content-type': 'application/octet-stream',
          'x-artifact-name': encodeURIComponent(filename),
        },
        payload,
      })
    expect((await get(endpoint)).statusCode).toBe(401)
    expect((await upload('model.stl', stl, origin, '')).statusCode).toBe(401)
    expect(
      (await upload('model.stl', stl, 'https://elsewhere.example')).statusCode,
    ).toBe(403)
    expect((await upload('../model.stl')).json()).toEqual({
      error: { code: 'INVALID_ARTIFACT' },
    })
    expect(
      (await upload('model.stl', Buffer.from('solid sample'))).statusCode,
    ).toBe(400)
    expect(
      (await upload('model.stl', Buffer.alloc(maxArtifactBytes + 1))).json(),
    ).toEqual({ error: { code: 'ARTIFACT_TOO_LARGE' } })
    const uploaded = await upload('ébauche.stl')
    expect(uploaded.statusCode).toBe(201)
    expect(uploaded.json()).toMatchObject({
      filename: 'ébauche.stl',
      uploadedBy: 'Test Learner',
      size: 134,
      triangles: 1,
    })
    expect(await readdir(directory)).toEqual([uploaded.json().id])
    expect((await get(endpoint, admin)).json()).toEqual({
      entries: [uploaded.json()],
      hasMore: false,
    })
    const downloadPath = uploaded.headers.location!
    expect((await get(downloadPath)).statusCode).toBe(401)
    const downloaded = await get(downloadPath, admin)
    expect(downloaded.statusCode).toBe(200)
    expect(downloaded.headers['content-disposition']).toContain(
      "attachment; filename*=UTF-8''%C3%A9bauche.stl",
    )
    expect(downloaded.headers['cache-control']).toBe('no-store')
    expect(downloaded.headers['x-content-type-options']).toBe('nosniff')
    expect(downloaded.rawPayload).toEqual(stl)
  } finally {
    await harness.close()
  }
})
