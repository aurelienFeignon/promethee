import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { courseSourceSchema } from '@promethee/contracts'
import { courseDigest, createDatabase } from '@promethee/database'
import { expect, it } from 'vitest'
import { createApp } from '../../app'

it('keeps one private realization file per profile and lesson', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'promethee-realizations-'))
  const url = pathToFileURL(join(folder, 'test.db')).href
  const origin = 'http://localhost:5173'
  const root = fileURLToPath(new URL('../../../../../', import.meta.url))
  try {
    execFileSync('pnpm', ['db:migrate'], {
      cwd: root,
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    })
    const database = await createDatabase(url)
    const source = courseSourceSchema.parse(
      JSON.parse(
        await readFile(join(root, 'content/freecad/course.json'), 'utf8'),
      ),
    )
    await database.curriculum.publish(source, courseDigest(source))
    const app = await createApp({
      checkDatabase: database.check,
      auth: {
        repository: database.auth,
        curriculum: database.curriculum,
        artifacts: {
          directory: join(folder, 'files'),
          repository: database.artifacts,
        },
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
      const stl = Buffer.alloc(134)
      stl.writeUInt32LE(1, 80)
      const upload = async (filename: string, cookie: string) =>
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/artifacts',
            headers: {
              cookie,
              origin,
              'content-type': 'application/octet-stream',
              'x-artifact-name': encodeURIComponent(filename),
            },
            payload: stl,
          })
        ).json<{ id: string }>()
      const sketch = await upload('sketch.stl', learner)
      const plate = await upload('plate.stl', learner)
      const foreign = await upload('admin.stl', admin)
      const lessonUrl = '/api/v1/paths/freecad/modules/discovery/lessons'
      const endpoint = `${lessonUrl}/first-sketch/realization`
      const get = (path: string, cookie?: string) =>
        app.inject({ url: path, headers: cookie ? { cookie } : {} })
      const save = (
        artifactId: string,
        cookie: string,
        path = endpoint,
        requestOrigin = origin,
      ) =>
        app.inject({
          method: 'PUT',
          url: path,
          headers: { cookie, origin: requestOrigin },
          payload: { artifactId },
        })
      const remove = (cookie: string, requestOrigin = origin) =>
        app.inject({
          method: 'DELETE',
          url: endpoint,
          headers: { cookie, origin: requestOrigin },
        })

      expect((await get(endpoint)).statusCode).toBe(401)
      expect((await get(endpoint, learner)).json()).toEqual({
        realization: null,
      })
      expect(
        (await save(sketch.id, learner, endpoint, 'https://elsewhere.example'))
          .statusCode,
      ).toBe(403)
      expect((await save(foreign.id, learner)).json()).toEqual({
        error: { code: 'FORBIDDEN' },
      })
      expect(
        (await save('e34ef71b-69df-449b-bdd3-b3e21d199d03', learner))
          .statusCode,
      ).toBe(404)
      expect(
        (await save(sketch.id, learner, `${lessonUrl}/unknown/realization`))
          .statusCode,
      ).toBe(404)
      expect((await save('invalid', learner)).statusCode).toBe(400)

      const saved = await save(sketch.id, learner)
      expect(saved.statusCode).toBe(200)
      expect(saved.json()).toEqual({
        realization: {
          id: sketch.id,
          filename: 'sketch.stl',
          size: 134,
          triangles: 1,
          createdAt: expect.any(String),
          uploadedBy: 'Test Learner',
          attachedAt: expect.any(String),
        },
      })
      expect((await get(endpoint, learner)).json()).toEqual(saved.json())
      expect((await get(endpoint, admin)).json()).toEqual({
        realization: null,
      })
      const replaced = await save(plate.id, learner)
      expect(replaced.json().realization.filename).toBe('plate.stl')
      expect((await save(foreign.id, admin)).statusCode).toBe(200)

      await app.inject({
        method: 'POST',
        url: `${lessonUrl}/first-sketch/completion`,
        headers: { cookie: learner, origin },
      })
      expect(
        (await get('/api/v1/me/learning-history', learner)).json().entries,
      ).toEqual([
        expect.objectContaining({
          lessonSlug: 'first-sketch',
          realization: 'plate.stl',
        }),
      ])

      expect(
        (await remove(learner, 'https://elsewhere.example')).statusCode,
      ).toBe(403)
      expect((await remove(learner)).statusCode).toBe(204)
      expect((await remove(learner)).statusCode).toBe(204)
      expect((await get(endpoint, learner)).json()).toEqual({
        realization: null,
      })
      expect(
        (await get('/api/v1/me/learning-history', learner)).json().entries[0]
          .realization,
      ).toBeNull()
      expect((await get(endpoint, admin)).json().realization.filename).toBe(
        'admin.stl',
      )

      const mine = (
        await get('/api/v1/artifacts?mine=true&size=100', learner)
      ).json()
      expect(
        mine.entries
          .map(({ filename }: { filename: string }) => filename)
          .sort(),
      ).toEqual(['plate.stl', 'sketch.stl'])
      expect(
        (await get('/api/v1/artifacts?mine=yes', learner)).statusCode,
      ).toBe(400)
    } finally {
      await app.close()
      await database.close()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 60_000)
