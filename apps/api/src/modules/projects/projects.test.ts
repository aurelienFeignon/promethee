import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createDatabase } from '@promethee/database'
import { expect, it } from 'vitest'
import { createApp } from '../../app'

it('shares projects between authenticated profiles and validates creation', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'promethee-projects-'))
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
        origins: new Set([origin]),
      },
    })
    try {
      async function signIn(role: 'ADMIN' | 'LEARNER', displayName: string) {
        const account = await database.auth.createAccount({
          username: role.toLowerCase(),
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
      const endpoint = '/api/v1/projects'
      const get = (path: string, cookie: string) =>
        app.inject({ url: path, headers: { cookie } })
      const create = (name: string, cookie: string, requestOrigin = origin) =>
        app.inject({
          method: 'POST',
          url: endpoint,
          headers: { cookie, origin: requestOrigin },
          payload: { title: name, description: 'A first workshop project.' },
        })

      expect((await app.inject(endpoint)).statusCode).toBe(401)
      expect((await get(endpoint, admin)).json()).toEqual({
        entries: [],
        hasMore: false,
      })
      expect(
        (await create('Blocked', learner, 'https://elsewhere.example'))
          .statusCode,
      ).toBe(403)
      expect((await create('   ', learner)).statusCode).toBe(400)
      const first = await create('  Build a robot  ', learner)
      expect(first.statusCode).toBe(201)
      expect(first.json()).toEqual({
        id: expect.any(String),
        title: 'Build a robot',
        description: 'A first workshop project.',
        createdBy: 'Test Learner',
        createdAt: expect.any(String),
      })
      expect(first.headers.location).toBe(endpoint + '/' + first.json().id)
      const detail = await get(first.headers.location!, admin)
      expect(detail.json()).toEqual(first.json())
      expect(detail.headers['cache-control']).toBe('no-store')
      const second = await create('Build a lamp', admin)
      expect(second.statusCode).toBe(201)
      const list = await get(endpoint, learner)
      expect(list.json()).toEqual({
        entries: expect.arrayContaining([first.json(), second.json()]),
        hasMore: false,
      })
      expect((await get(endpoint + '?page=2', learner)).json()).toEqual({
        entries: [],
        hasMore: false,
      })
      expect((await get(endpoint + '/invalid', admin)).statusCode).toBe(400)
      expect(
        (await get(endpoint + '/e34ef71b-69df-449b-bdd3-b3e21d199d03', admin))
          .statusCode,
      ).toBe(404)
    } finally {
      await app.close()
      await database.close()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 15_000)
