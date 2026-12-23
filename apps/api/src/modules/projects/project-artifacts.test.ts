import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { maxProjectArtifacts } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { expect, it } from 'vitest'
import { createApp } from '../../app'

it('attaches library files to projects for both workshop profiles', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'promethee-project-files-'))
  const url = pathToFileURL(join(folder, 'test.db')).href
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
        projects: database.projects,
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
        return { id: account.id, cookie: 'promethee_session=' + token }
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
      const project = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/projects',
          headers: { cookie: learner.cookie, origin },
          payload: { title: 'Robot', description: '' },
        })
      ).json<{ id: string }>()
      const file = await upload('chassis.stl', admin.cookie)
      const list = `/api/v1/projects/${project.id}/artifacts`
      const item = (artifact: string) => `${list}/${artifact}`
      const send = (
        method: 'PUT' | 'DELETE',
        path: string,
        cookie: string,
        requestOrigin = origin,
      ) =>
        app.inject({
          method,
          url: path,
          headers: { cookie, origin: requestOrigin },
        })
      const get = (path: string, cookie?: string) =>
        app.inject({ url: path, headers: cookie ? { cookie } : {} })

      expect((await get(list)).statusCode).toBe(401)
      expect((await get(list, admin.cookie)).json()).toEqual({ entries: [] })
      expect(
        (
          await send(
            'PUT',
            item(file.id),
            learner.cookie,
            'https://elsewhere.example',
          )
        ).statusCode,
      ).toBe(403)
      const attached = await send('PUT', item(file.id), learner.cookie)
      expect(attached.statusCode).toBe(201)
      expect(attached.json()).toEqual({
        id: file.id,
        filename: 'chassis.stl',
        size: 134,
        triangles: 1,
        createdAt: expect.any(String),
        uploadedBy: 'Test Admin',
        attachedAt: expect.any(String),
        attachedBy: 'Test Learner',
      })
      const replay = await send('PUT', item(file.id), admin.cookie)
      expect(replay.statusCode).toBe(200)
      expect(replay.json()).toEqual(attached.json())
      expect((await get(list, admin.cookie)).json()).toEqual({
        entries: [attached.json()],
      })

      const unknown = 'e34ef71b-69df-449b-bdd3-b3e21d199d03'
      expect((await send('PUT', item(unknown), admin.cookie)).statusCode).toBe(
        404,
      )
      expect(
        (
          await send(
            'PUT',
            `/api/v1/projects/${unknown}/artifacts/${file.id}`,
            admin.cookie,
          )
        ).statusCode,
      ).toBe(404)
      expect(
        (await send('PUT', item('invalid'), admin.cookie)).statusCode,
      ).toBe(400)
      expect(
        (await get(`/api/v1/projects/${unknown}/artifacts`, admin.cookie))
          .statusCode,
      ).toBe(404)

      expect(
        (
          await send(
            'DELETE',
            item(file.id),
            admin.cookie,
            'https://elsewhere.example',
          )
        ).statusCode,
      ).toBe(403)
      expect(
        (await send('DELETE', item(file.id), admin.cookie)).statusCode,
      ).toBe(204)
      expect(
        (await send('DELETE', item(file.id), admin.cookie)).statusCode,
      ).toBe(204)
      expect((await get(list, learner.cookie)).json()).toEqual({ entries: [] })
      expect(
        (await get(`/api/v1/artifacts/${file.id}/download`, learner.cookie))
          .statusCode,
      ).toBe(200)

      const files = []
      for (let index = 0; index <= maxProjectArtifacts; index++)
        files.push(await upload(`part-${index}.stl`, learner.cookie))
      for (const { id } of files.slice(0, maxProjectArtifacts))
        expect((await send('PUT', item(id), learner.cookie)).statusCode).toBe(
          201,
        )
      const refused = await send('PUT', item(files.at(-1)!.id), learner.cookie)
      expect(refused.statusCode).toBe(409)
      expect(refused.json()).toEqual({
        error: {
          code: 'ATTACHMENT_LIMIT',
          params: { limit: maxProjectArtifacts },
        },
      })
      const full = (await get(list, admin.cookie)).json()
      expect(full.entries.map(({ id }: { id: string }) => id)).toEqual(
        files.slice(0, maxProjectArtifacts).map(({ id }) => id),
      )
      const library = (
        await get(
          `/api/v1/artifacts?size=${maxProjectArtifacts + 1}`,
          admin.cookie,
        )
      ).json()
      expect(library.entries).toHaveLength(maxProjectArtifacts + 1)
      expect(library.hasMore).toBe(true)
      expect(
        (await get('/api/v1/artifacts?size=101', admin.cookie)).statusCode,
      ).toBe(400)
    } finally {
      await app.close()
      await database.close()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 30_000)
