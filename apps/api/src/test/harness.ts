import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createDatabase } from '@promethee/database'
import { createApp } from '../app'
import type { AuthOptions } from '../modules/auth/routes'

type Database = Awaited<ReturnType<typeof createDatabase>>

export const origin = 'http://localhost:5173'

/**
 * Copies the SQLite template migrated once by `vitest.global-setup.ts` into
 * `folder` and returns the URL of the copy.
 */
export async function migratedDatabaseUrl(folder: string): Promise<string> {
  const template = process.env.PROMETHEE_TEST_DATABASE
  if (!template) {
    throw new Error(
      'PROMETHEE_TEST_DATABASE is not set: run the tests through Vitest so the global setup migrates the template database.',
    )
  }
  const file = join(folder, 'test.db')
  await copyFile(template, file)
  return pathToFileURL(file).href
}

/**
 * Starts the API on a freshly migrated SQLite file in its own temporary folder.
 * `configure` chooses the modules (and may wrap their repositories).
 */
export async function createHarness(
  configure: (database: Database, folder: string) => Partial<AuthOptions>,
  origins: Iterable<string> = [origin],
  logs?: string[],
) {
  const folder = await mkdtemp(join(tmpdir(), 'promethee-api-'))
  const url = await migratedDatabaseUrl(folder)
  const database = await createDatabase(url)
  const app = await createApp({
    checkDatabase: database.check,
    ...(logs && {
      logLevel: 'trace',
      logStream: { write: (line: string) => void logs.push(line) },
    }),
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
