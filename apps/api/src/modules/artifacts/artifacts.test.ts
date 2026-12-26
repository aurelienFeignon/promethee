import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { maxArtifactBytes } from '@promethee/contracts'
import { expect, it } from 'vitest'
import { createHarness, origin } from '../../test/harness'
import { binaryStl, cubeStl } from '../../test/stl'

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
    const learner = (await harness.signIn('CHILD')).cookie
    const admin = (await harness.signIn('PARENT')).cookie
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

it('checks the STL of a template again, manifold and inside the plate, before keeping it', async () => {
  const harness = await createHarness((database, folder) => ({
    artifacts: {
      directory: join(folder, 'files'),
      repository: database.artifacts,
    },
  }))
  const { app } = harness
  try {
    const learner = (await harness.signIn('CHILD')).cookie
    const upload = (payload: Buffer, template: string) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/artifacts/templates/${template}`,
        headers: {
          cookie: learner,
          origin,
          'content-type': 'application/octet-stream',
        },
        payload,
      })
    const triangle = binaryStl([[0, 0, 0, 20, 0, 0, 0, 20, 0]])
    // The library route takes any binary STL, as before.
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/artifacts',
          headers: {
            cookie: learner,
            origin,
            'content-type': 'application/octet-stream',
            'x-artifact-name': 'box-with-lid.stl',
          },
          payload: triangle,
        })
      ).statusCode,
    ).toBe(201)
    expect((await upload(triangle, 'box-with-lid')).json()).toEqual({
      error: { code: 'MESH_NOT_MANIFOLD', params: { reason: 'NotManifold' } },
    })
    expect((await upload(cubeStl(300), 'phone-stand')).json()).toEqual({
      error: { code: 'MESH_OUT_OF_BED', params: { x: 300, y: 300, z: 300 } },
    })
    expect((await upload(Buffer.alloc(10), 'phone-stand')).json()).toEqual({
      error: { code: 'INVALID_ARTIFACT' },
    })
    // Only a reviewed template has a route.
    expect((await upload(cubeStl(20), 'bird-feeder')).statusCode).toBe(400)
    // The keychain stays in the browser: never in the library (A14
    // révisée), by its route or by its name.
    const keychain = await upload(cubeStl(20), 'text-keychain')
    expect(keychain.statusCode).toBe(400)
    expect(keychain.json()).toEqual({
      error: { code: 'TEMPLATE_BROWSER_ONLY' },
    })
    // Refused before its body is read: a body past the limit, or of a
    // type the route does not parse, gets the same answer.
    for (const [type, payload] of [
      ['application/octet-stream', Buffer.alloc(maxArtifactBytes + 1)],
      ['application/json', '{not json'],
    ] as const) {
      const early = await app.inject({
        method: 'POST',
        url: '/api/v1/artifacts/templates/text-keychain',
        headers: { cookie: learner, origin, 'content-type': type },
        payload,
      })
      expect(early.statusCode).toBe(400)
      expect(early.json()).toEqual({ error: { code: 'TEMPLATE_BROWSER_ONLY' } })
    }
    // The authentication still comes first.
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/artifacts/templates/text-keychain',
          headers: { origin, 'content-type': 'application/octet-stream' },
          payload: cubeStl(20),
        })
      ).statusCode,
    ).toBe(401)
    for (const name of ['portecles.stl', 'PorteCles.STL'])
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/artifacts',
            headers: {
              cookie: learner,
              origin,
              'content-type': 'application/octet-stream',
              'x-artifact-name': name,
            },
            payload: cubeStl(20),
          })
        ).json(),
      ).toEqual({ error: { code: 'TEMPLATE_BROWSER_ONLY' } })
    const kept = await upload(cubeStl(20), 'box-with-lid')
    expect(kept.statusCode).toBe(201)
    expect(kept.json()).toMatchObject({
      filename: 'box-with-lid.stl',
      triangles: 12,
    })
    // Its verdict is kept on it, for its print slip (T8).
    expect(
      await harness.database.artifacts.meshCheck(
        kept.json<{ id: string }>().id,
      ),
    ).toEqual({ ok: true, triangles: 12, size: [20, 20, 20] })
    // Refused files are not kept.
    expect(await readdir(join(harness.folder, 'files'))).toHaveLength(2)
  } finally {
    await harness.close()
  }
})

it('refuses a template part whose check fails, or when the checks are busy', async () => {
  const answers = [
    { ok: false, code: 'CHECK_FAILED', reason: 'timeout' },
    { ok: false, code: 'TOO_MANY_TRIANGLES' },
    'busy',
  ] as const
  const harness = await createHarness((database, folder) => ({
    artifacts: {
      directory: join(folder, 'files'),
      repository: database.artifacts,
      meshChecker: { check: async () => answers[checked++]! },
    },
  }))
  let checked = 0
  try {
    const learner = (await harness.signIn('CHILD')).cookie
    const upload = () =>
      harness.app.inject({
        method: 'POST',
        url: '/api/v1/artifacts/templates/phone-stand',
        headers: {
          cookie: learner,
          origin,
          'content-type': 'application/octet-stream',
        },
        payload: cubeStl(20),
      })
    expect((await upload()).json()).toEqual({
      error: { code: 'MESH_CHECK_FAILED', params: { reason: 'timeout' } },
    })
    expect((await upload()).json()).toEqual({
      error: { code: 'INVALID_ARTIFACT' },
    })
    const busy = await upload()
    expect(busy.statusCode).toBe(503)
    expect(busy.json()).toEqual({ error: { code: 'MESH_CHECK_BUSY' } })
  } finally {
    await harness.close()
  }
})
