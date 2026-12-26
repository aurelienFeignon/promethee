import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const directory = mkdtempSync(join(tmpdir(), 'promethee-e2e-'))
// A keyring key of the run only, removed with its folder. Provider keys are
// checked by the stand-in verifier, accepted under NODE_ENV=test only: no
// call to a provider, and only fake keys. The assistant answers with the
// echo model, accepted under NODE_ENV=test only as well.
const keyring = join(directory, 'ai-keyring')
writeFileSync(keyring, randomBytes(32), { mode: 0o400 })
const env = {
  ...process.env,
  ARTIFACTS_DIR: join(directory, 'artifacts'),
  DATABASE_URL: pathToFileURL(join(directory, 'test.db')).href,
  AI_KEYRING_FILE: keyring,
  PROMETHEE_TEST_KEY_VERIFIER: 'stub',
  PROMETHEE_TEST_AGENT_MODEL: 'echo',
  NODE_ENV: 'test',
}
process.on('exit', () => rmSync(directory, { recursive: true, force: true }))
const result = spawnSync('pnpm', ['db:migrate'], { env, stdio: 'inherit' })
if (result.status !== 0) process.exit(result.status ?? 1)

// The operator first: the children are linked to it.
const seedAdmin = spawnSync(
  'pnpm',
  ['user:create', 'PARENT', 'reviewer@example.com', 'Test Admin', '--operator'],
  {
    env,
    input: 'admin-test-password',
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (seedAdmin.status !== 0) process.exit(seedAdmin.status ?? 1)

// An adult of its own for the assistant's tools, so that its key never
// shows up in the other specs, which run in parallel.
const seedBuilder = spawnSync(
  'pnpm',
  ['user:create', 'PARENT', 'builder@example.com', 'Test Builder'],
  {
    env,
    input: 'builder-test-password',
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (seedBuilder.status !== 0) process.exit(seedBuilder.status ?? 1)

// An adult of its own for the plans of projects (T6): its proposals and
// its board never show up in the other specs.
const seedPlanner = spawnSync(
  'pnpm',
  ['user:create', 'PARENT', 'planner@example.com', 'Test Planner'],
  {
    env,
    input: 'planner-test-password',
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (seedPlanner.status !== 0) process.exit(seedPlanner.status ?? 1)

// A second one for the board that moved: each plan scenario has its own
// conversation, its own key and its own board.
const seedReplanner = spawnSync(
  'pnpm',
  ['user:create', 'PARENT', 'replanner@example.com', 'Test Replanner'],
  {
    env,
    input: 'replanner-test-password',
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (seedReplanner.status !== 0) process.exit(seedReplanner.status ?? 1)

// A parent and a child of their own for the child's assistant: the grant
// and its revocation never touch the other specs, which run in parallel.
const seedGuardian = spawnSync(
  'pnpm',
  ['user:create', 'PARENT', 'guardian@example.com', 'Test Guardian'],
  {
    env,
    input: 'guardian-test-password',
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (seedGuardian.status !== 0) process.exit(seedGuardian.status ?? 1)

// January ten years ago: the learner is 10 for the whole current year.
const born = `${new Date().getUTCFullYear() - 10}-01`
const child = (
  username,
  displayName,
  password,
  guardian = 'reviewer@example.com',
) =>
  spawnSync(
    'pnpm',
    [
      'user:create',
      'CHILD',
      username,
      displayName,
      '--guardian',
      guardian,
      '--born',
      born,
      '--grant',
      'all',
    ],
    { env, input: password, stdio: ['pipe', 'inherit', 'inherit'] },
  )
const seed = child('tester', 'Test Learner', 'test-only-password')
if (seed.status !== 0) process.exit(seed.status ?? 1)

// A learner of its own for the project materials, so that its projects
// never show up in the other specs, which run in parallel.
const seedMaker = child('maker', 'Test Maker', 'maker-test-password')
if (seedMaker.status !== 0) process.exit(seedMaker.status ?? 1)

const seedPupil = child(
  'pupil',
  'Test Pupil',
  'pupil-test-password',
  'guardian@example.com',
)
if (seedPupil.status !== 0) process.exit(seedPupil.status ?? 1)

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
