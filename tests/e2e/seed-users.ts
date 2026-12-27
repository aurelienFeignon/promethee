/**
 * Creates the accounts of the end-to-end API in one process, in order, as
 * `pnpm user:create` does one at a time: stdin holds a JSON list of
 * `[arguments, password]`. Run from `apps/api` by `start-api.mjs`.
 */
import { Readable } from 'node:stream'
import { text } from 'node:stream/consumers'
import { createUser } from '../../apps/api/src/scripts/create-user'

const accounts = JSON.parse(await text(process.stdin)) as [string[], string][]
for (const [argv, password] of accounts) {
  const code = await createUser(argv, {
    stdin: Readable.from([password]),
    stdout: process.stdout,
    stderr: process.stderr,
    databaseUrl: process.env.DATABASE_URL!,
  })
  if (code) process.exit(code)
}
