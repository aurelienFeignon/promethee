import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createDatabase } from '@promethee/database'
import { createApp } from '../app'
import type { AuthOptions } from '../modules/auth/routes'

type Database = Awaited<ReturnType<typeof createDatabase>>

export const origin = 'http://localhost:5173'

/**
 * Starts the API on a freshly migrated SQLite file in its own temporary folder.
 * `configure` chooses the modules (and may wrap their repositories).
 */
export async function createHarness(
  configure: (database: Database, folder: string) => Partial<AuthOptions>,
  origins: Iterable<string> = [origin],
) {
  const folder = await mkdtemp(join(tmpdir(), 'promethee-api-'))
  const url = pathToFileURL(join(folder, 'test.db')).href
  try {
    execFileSync('pnpm', ['db:migrate'], {
      cwd: fileURLToPath(new URL('../../../../', import.meta.url)),
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    })
  } catch (error) {
    await rm(folder, { recursive: true, force: true })
    throw error
  }
  const database = await createDatabase(url)
  const app = await createApp({
    checkDatabase: database.check,
    auth: {
      repository: database.auth,
      origins: new Set(origins),
      ...configure(database, folder),
    },
  })

  /** Creates an account with a valid session and returns its cookie. */
  async function signIn(role: 'ADMIN' | 'LEARNER') {
    const account = await database.auth.createAccount({
      email: `${randomUUID()}@example.com`,
      displayName: role === 'ADMIN' ? 'Test Admin' : 'Test Learner',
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
    return { ...account, cookie: 'promethee_session=' + token }
  }

  async function close() {
    await app.close()
    await database.close()
    await rm(folder, { recursive: true, force: true })
  }

  return { app, database, folder, signIn, close }
}
