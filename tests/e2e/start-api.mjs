import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const directory = mkdtempSync(join(tmpdir(), 'promethee-e2e-'))
const env = {
  ...process.env,
  ARTIFACTS_DIR: join(directory, 'artifacts'),
  DATABASE_URL: pathToFileURL(join(directory, 'test.db')).href,
}
process.on('exit', () => rmSync(directory, { recursive: true, force: true }))
const result = spawnSync('pnpm', ['db:migrate'], { env, stdio: 'inherit' })
if (result.status !== 0) process.exit(result.status ?? 1)

// January ten years ago: the learner is 10 for the whole current year.
const born = `${new Date().getUTCFullYear() - 10}-01`
const seed = spawnSync(
  'pnpm',
  [
    'user:create',
    'LEARNER',
    'tester@example.com',
    'Test Learner',
    '--born',
    born,
  ],
  { env, input: 'test-only-password', stdio: ['pipe', 'inherit', 'inherit'] },
)
if (seed.status !== 0) process.exit(seed.status ?? 1)

// A learner of its own for the project materials, so that its projects
// never show up in the other specs, which run in parallel.
const seedMaker = spawnSync(
  'pnpm',
  ['user:create', 'LEARNER', 'maker@example.com', 'Test Maker', '--born', born],
  { env, input: 'maker-test-password', stdio: ['pipe', 'inherit', 'inherit'] },
)
if (seedMaker.status !== 0) process.exit(seedMaker.status ?? 1)

const seedAdmin = spawnSync(
  'pnpm',
  ['user:create', 'ADMIN', 'reviewer@example.com', 'Test Admin'],
  {
    env,
    input: 'admin-test-password',
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (seedAdmin.status !== 0) process.exit(seedAdmin.status ?? 1)

const publish = spawnSync(
  'pnpm',
  ['content:publish', 'content/freecad/course.json'],
  { env, stdio: 'inherit' },
)
if (publish.status !== 0) process.exit(publish.status ?? 1)

for (const course of ['3d-printing', 'electronics']) {
  const result = spawnSync(
    'pnpm',
    ['content:publish', `content/${course}/course.json`],
    { env, stdio: 'inherit' },
  )
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const exercise = spawnSync(
  'pnpm',
  [
    'content:publish-exercise',
    'freecad',
    'discovery',
    'first-sketch',
    'content/freecad/first-sketch-exercise.json',
  ],
  { env, stdio: 'inherit' },
)
if (exercise.status !== 0) process.exit(exercise.status ?? 1)

const server = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
  cwd: 'apps/api',
  env,
  stdio: 'inherit',
})
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.kill(signal))
}
server.on('exit', (code) => {
  process.exitCode = code ?? 1
})
