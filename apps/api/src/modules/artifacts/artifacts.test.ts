import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { maxArtifactBytes } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { expect, it } from 'vitest'
import { createApp } from '../../app'

it('validates uploads and shares STL downloads only within the authenticated workshop', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'promethee-artifacts-'))
  const url = pathToFileURL(join(folder, 'test.db')).href
  const directory = join(folder, 'files')
  const origin = 'http://localhost:5173'
  try {
    execFileSync('pnpm', ['db:migrate'], {
      cwd: fileURLToPath(new URL('../../../../../', import.meta.url)),
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    })
    const database = await createDatabase(url)
    const app = await createApp({
      checkDatabase: database.check,
      auth: {
        repository: database.auth,
        artifacts: { directory, repository: database.artifacts },
        origins: new Set([origin]),
      },
    })
    try {
      async function signIn(role: 'ADMIN' | 'LEARNER', displayName: string) {
        const account = await database.auth.createAccount({
          email: `${role.toLowerCase()}@example.com`,
          displayName,
          role,
          passwordHash: 'unused',
        })
        const token = randomBytes(32).toString('hex')
        await database.auth.createSession(
          account.id,
          createHash('sha256').update(token).digest('hex'),
          new Date(Date.now() + 60_000),
          new Date(),
        )
        return 'promethee_session=' + token
      }
      const learner = await signIn('LEARNER', 'Test Learner')
      const admin = await signIn('ADMIN', 'Test Admin')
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
        (await upload('model.stl', stl, 'https://elsewhere.example'))
          .statusCode,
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
      await app.close()
      await database.close()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 15_000)
