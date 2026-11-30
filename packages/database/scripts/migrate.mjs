import { spawnSync } from 'node:child_process'
import { mkdir, open } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [subcommand, ...options] = process.argv.slice(2)
if (subcommand !== 'deploy' && subcommand !== 'dev') {
  throw new Error('Expected a Prisma migration command: deploy or dev')
}

const url =
  process.env.DATABASE_URL ??
  pathToFileURL(resolve('../../data/promethee.db')).href
const filename = fileURLToPath(url)
await mkdir(dirname(filename), { recursive: true, mode: 0o700 })

// The Prisma 7.10 SQLite engine requires the database file to exist before migration.
await (await open(filename, 'a', 0o600)).close()
const env = { ...process.env, DATABASE_URL: url }

// Prisma deploy can take a write lock even when there are no pending migrations.
if (subcommand === 'deploy' && options.length === 0) {
  const status = spawnSync('pnpm', ['exec', 'prisma', 'migrate', 'status'], {
    env,
    encoding: 'utf8',
  })
  if (status.status === 0) {
    process.stdout.write(status.stdout)
    process.exit(0)
  }
}

const result = spawnSync(
  'pnpm',
  ['exec', 'prisma', 'migrate', subcommand, ...options],
  {
    env,
    stdio: 'inherit',
  },
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
