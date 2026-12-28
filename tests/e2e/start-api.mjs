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

// The accounts, created in one process (`seed-users.ts`): a `pnpm
// user:create` each would start a process per account, past the minute
// the web server gets to start.
const parent = (email, displayName, password, ...flags) => [
  ['PARENT', email, displayName, ...flags],
  password,
]
// January ten years ago: the learner is 10 for the whole current year.
const born = `${new Date().getUTCFullYear() - 10}-01`
const child = (
  username,
  displayName,
  password,
  guardian = 'reviewer@example.com',
) => [
  [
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
  password,
]
const accounts = [
  // The operator first: the children are linked to it.
  parent(
    'reviewer@example.com',
    'Test Admin',
    'admin-test-password',
    '--operator',
  ),
  // An adult of its own for the assistant's tools, so that its key never
  // shows up in the other specs, which run in parallel.
  parent('builder@example.com', 'Test Builder', 'builder-test-password'),
  // An adult of its own for the plans of projects (T6): its proposals and
  // its board never show up in the other specs.
  parent('planner@example.com', 'Test Planner', 'planner-test-password'),
  // A second one for the board that moved: each plan scenario has its own
  // conversation, its own key and its own board.
  parent('replanner@example.com', 'Test Replanner', 'replanner-test-password'),
  // A parent and a child of their own for each scenario of the child's
  // assistant: the opening, the session read, the closing. Each grant
  // never touches the other specs, which run in parallel.
  parent('guardian@example.com', 'Test Guardian', 'guardian-test-password'),
  parent('reader@example.com', 'Test Reader', 'reader-test-password'),
  parent('closer@example.com', 'Test Closer', 'closer-test-password'),
  // The adult's assistant: one adult per conversation, away from the
  // operator that other specs share.
  parent('talker@example.com', 'Test Talker', 'talker-test-password'),
  parent('stopper@example.com', 'Test Stopper', 'stopper-test-password'),
  // The practical reviews: a parent, not the operator, reviews its own
  // child only, whatever the other learners passed.
  parent('mentor@example.com', 'Test Mentor', 'mentor-test-password'),
  child('tester', 'Test Learner', 'test-only-password'),
  // A learner of its own for the project materials, so that its projects
  // never show up in the other specs, which run in parallel.
  child('maker', 'Test Maker', 'maker-test-password'),
  child('pupil', 'Test Pupil', 'pupil-test-password', 'guardian@example.com'),
  child(
    'chatter',
    'Test Chatter',
    'chatter-test-password',
    'reader@example.com',
  ),
  child('asker', 'Test Asker', 'asker-test-password', 'closer@example.com'),
  // One learner per journey of the foundation spec, each from a progress
  // of its own: the player, the review of a completed lesson, the
  // progress, the practical reviews and the files.
  child('sketcher', 'Test Sketcher', 'sketcher-test-password'),
  child('rereader', 'Test Rereader', 'rereader-test-password'),
  child('progresser', 'Test Progresser', 'progresser-test-password'),
  child(
    'apprentice',
    'Test Apprentice',
    'apprentice-test-password',
    'mentor@example.com',
  ),
  child('crafter', 'Test Crafter', 'crafter-test-password'),
  // A learner of its own for the quiz of a lesson (ADR 0006, « Précisions
  // des quiz »): its lessons and its attempts never show up elsewhere.
  child('quizzer', 'Test Quizzer', 'quizzer-test-password'),
  // A learner of its own for the figures of a lesson, read only.
  child('viewer', 'Test Viewer', 'viewer-test-password'),
]
const seed = spawnSync(
  'pnpm',
  [
    '--filter',
    '@promethee/api',
    'exec',
    'tsx',
    '../../tests/e2e/seed-users.ts',
  ],
  {
    env,
    input: JSON.stringify(accounts),
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (seed.status !== 0) process.exit(seed.status ?? 1)

const publish = spawnSync(
  'pnpm',
  ['content:publish', 'content/freecad/course.json'],
  { env, stdio: 'inherit' },
)
if (publish.status !== 0) process.exit(publish.status ?? 1)

for (const file of [
  ...['3d-printing', 'electronics', '3d-printer-start'].map(
    (course) => `content/${course}/course.json`,
  ),
  // A test course whose lesson shows a figure, never a real course.
  'tests/e2e/fixtures/figure-course/course.json',
]) {
  const result = spawnSync('pnpm', ['content:publish', file], {
    env,
    stdio: 'inherit',
  })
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

// Quizzes of the e2e journey only: on the slicing lesson of the print
// slip, and on a lesson that opens no tool (amendment of 28/12).
for (const file of ['slice-calibration-cube-quiz', 'remove-and-clean-quiz']) {
  const quiz = spawnSync(
    'pnpm',
    [
      'content:publish-quiz',
      '3d-printer-start',
      `tests/e2e/fixtures/${file}.json`,
    ],
    { env, stdio: 'inherit' },
  )
  if (quiz.status !== 0) process.exit(quiz.status ?? 1)
}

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
