import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { infoSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { createApp } from './app'

describe('foundation API', () => {
  it('serves liveness, the versioned contract and its OpenAPI description', async () => {
    const app = await createApp({ checkDatabase: async () => 0 })
    try {
      const live = await app.inject('/health/live')
      expect(live.statusCode).toBe(200)
      expect(live.json()).toEqual({ status: 'ok' })
      const info = await app.inject({
        url: '/api/v1/info',
        headers: { 'accept-language': 'de, en-GB;q=0.8, fr;q=0.5' },
      })
      expect(info.statusCode).toBe(200)
      expect(info.headers['content-language']).toBe('en')
      // Without the keyring, the assistant is said unavailable.
      expect(infoSchema.parse(info.json())).toEqual({
        name: 'Prométhée',
        apiVersion: 1,
        aiAvailable: false,
      })

      const openapi = await app.inject('/api/docs/json')
      expect(openapi.statusCode).toBe(200)
      expect(
        openapi.json().paths['/api/v1/info'].get.responses['200'],
      ).toBeDefined()
      const missing = await app.inject('/missing')
      expect(missing.statusCode).toBe(404)
      expect(missing.json()).toEqual({ error: { code: 'NOT_FOUND' } })
    } finally {
      await app.close()
    }
  })

  it('reports readiness only after applying the SQLite migration', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'promethee-integration-'))
    const url = pathToFileURL(join(folder, 'test.db')).href
    const migrate = (databaseUrl: string) =>
      execFileSync('pnpm', ['db:migrate'], {
        cwd: fileURLToPath(new URL('../../../', import.meta.url)),
        env: { ...process.env, DATABASE_URL: databaseUrl },
      })
    try {
      const freshUrl = pathToFileURL(join(folder, 'fresh', 'empty.db')).href
      migrate(freshUrl)
      const fresh = await createDatabase(freshUrl)
      try {
        expect(await fresh.check()).toBe(0)
      } finally {
        await fresh.close()
      }
      const database = await createDatabase(url)
      const app = await createApp({ checkDatabase: database.check })
      try {
        const unavailable = await app.inject('/health/ready')
        expect(unavailable.statusCode).toBe(503)
        expect(unavailable.json()).toEqual({
          error: { code: 'DATABASE_UNAVAILABLE' },
        })
        await database.close()
        migrate(url)
        const ready = await app.inject('/health/ready')
        expect(ready.statusCode).toBe(200)
        expect(ready.json()).toEqual({ status: 'ready' })
      } finally {
        await app.close()
        await database.close()
      }
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  }, 30_000)
})
