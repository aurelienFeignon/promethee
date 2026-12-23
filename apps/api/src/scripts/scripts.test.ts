import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { CourseSource, ExerciseSource } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { verifyPassword } from '../modules/auth/password.js'
import { createUser } from './create-user.js'
import { publishCourse } from './publish-course.js'
import { publishExercise } from './publish-exercise.js'
import { setUserEmail } from './set-user-email.js'

let folder: string
let databaseUrl: string
let database: Awaited<ReturnType<typeof createDatabase>>

function output() {
  const chunks: string[] = []
  return {
    write: (text: string) => chunks.push(text),
    get text() {
      return chunks.join('')
    },
  }
}

function io(input = '', isTTY?: boolean) {
  return {
    stdin: Object.assign(Readable.from([input]), { isTTY }),
    stdout: output(),
    stderr: output(),
    databaseUrl,
  }
}

async function json(name: string, value: unknown) {
  const path = join(folder, name)
  await writeFile(path, JSON.stringify(value))
  return path
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-scripts-'))
  databaseUrl = pathToFileURL(join(folder, 'test.db')).href
  execFileSync('pnpm', ['db:migrate'], {
    cwd: fileURLToPath(new URL('../../../../', import.meta.url)),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  })
  database = await createDatabase(databaseUrl)
})

afterAll(async () => {
  await database?.close()
  await rm(folder, { recursive: true, force: true })
})

describe('user:create', () => {
  const usage =
    'Usage: pnpm user:create ADMIN|LEARNER email "Display name" (password on stdin)\n'

  it.each([
    ['missing arguments', ['ADMIN', 'admin@example.com']],
    ['an unknown role', ['OWNER', 'admin@example.com', 'Admin']],
    ['an invalid email', ['ADMIN', 'not-an-email', 'Admin']],
    ['a blank display name', ['ADMIN', 'admin@example.com', '  ']],
  ])('prints the usage for %s', async (_name, argv) => {
    const streams = io('a long enough password')
    expect(await createUser(argv, streams)).toBe(1)
    expect(streams.stderr.text).toBe(usage)
    expect(streams.stdout.text).toBe('')
  })

  it('refuses an interactive terminal instead of echoing the password', async () => {
    const streams = io('', true)
    expect(
      await createUser(['ADMIN', 'tty@example.com', 'Admin'], streams),
    ).toBe(1)
    expect(streams.stderr.text).toBe(usage)
  })

  it.each([
    ['too short', 'short'],
    ['multi-line', 'a long enough password\n'],
    ['too long', 'x'.repeat(257)],
  ])('rejects a %s password', async (_name, password) => {
    const streams = io(password)
    expect(
      await createUser(['LEARNER', 'weak@example.com', 'Weak'], streams),
    ).toBe(1)
    expect(streams.stderr.text).toBe(
      'Password must be 12 to 256 characters with no line break.\n',
    )
    expect(await database.auth.findAccount('weak@example.com')).toBeNull()
  })

  it('creates an account with a hashed password once per email', async () => {
    const streams = io('correct horse battery')
    expect(
      await createUser(['ADMIN', ' Papa@Example.com ', ' Papa '], streams),
    ).toBe(0)
    expect(streams.stdout.text).toBe('Account created.\n')
    const account = await database.auth.findAccount('papa@example.com')
    expect(account).toMatchObject({ role: 'ADMIN', displayName: 'Papa' })
    expect(account!.passwordHash).not.toContain('correct horse battery')
    expect(
      await verifyPassword('correct horse battery', account!.passwordHash),
    ).toBe(true)

    const again = io('another long password')
    expect(
      await createUser(['LEARNER', 'papa@example.com', 'Other'], again),
    ).toBe(1)
    expect(again.stderr.text).toBe(
      'Could not create the account. Check the migration and email availability.\n',
    )
    expect(await database.auth.findAccount('papa@example.com')).toMatchObject({
      role: 'ADMIN',
    })
  })
})

describe('user:set-email', () => {
  async function account(email: string) {
    return database.auth.createAccount({
      email,
      displayName: 'Mail',
      role: 'LEARNER',
      passwordHash: 'unused',
    })
  }

  it.each([
    ['missing arguments', ['louve']],
    ['an invalid username', ['-bad', 'louve@example.com']],
    ['an invalid email', ['louve', 'nope']],
  ])('prints the usage for %s', async (_name, argv) => {
    const streams = io()
    expect(await setUserEmail(argv, streams)).toBe(1)
    expect(streams.stderr.text).toBe(
      'Usage: pnpm user:set-email username email\n',
    )
  })

  it('updates the email of an existing account', async () => {
    const { id, username } = await account('old@example.com')
    const streams = io()
    expect(
      await setUserEmail([username.toUpperCase(), 'New@Example.com'], streams),
    ).toBe(0)
    expect(streams.stdout.text).toBe('Account email updated.\n')
    expect(await database.auth.findAccount('new@example.com')).toMatchObject({
      id,
    })
  })

  it('reports an unknown account', async () => {
    const streams = io()
    expect(await setUserEmail(['ghost', 'ghost@example.com'], streams)).toBe(1)
    expect(streams.stderr.text).toBe('Account not found.\n')
  })

  it('reports an email that is already taken', async () => {
    await account('taken@example.com')
    const { username } = await account('free@example.com')
    const streams = io()
    expect(await setUserEmail([username, 'taken@example.com'], streams)).toBe(1)
    expect(streams.stderr.text).toBe(
      'Could not update the email. Check the migration and email availability.\n',
    )
    expect(await database.auth.findAccount('free@example.com')).not.toBeNull()
  })
})

function lesson(slug: string, summary = 'Résumé') {
  return {
    slug,
    minutes: 15,
    translations: {
      fr: {
        title: `Leçon ${slug}`,
        summary,
        steps: [{ title: 'Étape', instruction: 'Faire.' }],
      },
    },
  }
}

function course(slug: string, lessons = [lesson('first')]): CourseSource {
  return {
    slug,
    translations: { fr: { title: 'Parcours', summary: 'Résumé' } },
    modules: [
      { slug: 'basics', translations: { fr: { title: 'Bases' } }, lessons },
    ],
  }
}

describe('content:publish', () => {
  const usage =
    'Usage: pnpm content:publish path/to/course.json [--extend | --revise-from previous.json]'

  it.each([
    ['no file', []],
    ['an unknown flag', ['course.json', '--force']],
    ['a revision without base', ['course.json', '--revise-from']],
    ['extra arguments', ['course.json', '--extend', 'more']],
  ])('prints the usage for %s', async (_name, argv) => {
    await expect(publishCourse(argv, io())).rejects.toThrow(usage)
  })

  it('rejects an invalid course file', async () => {
    const path = await json('invalid.json', { slug: 'Not A Slug' })
    await expect(publishCourse([path], io())).rejects.toThrow()
  })

  it('publishes a course idempotently and refuses different content', async () => {
    const source = course('script-course')
    const path = await json('course.json', source)
    for (let attempt = 0; attempt < 2; attempt++) {
      const streams = io()
      await publishCourse([path], streams)
      expect(streams.stdout.text).toBe('Published: script-course\n')
    }
    const changed = await json('changed.json', {
      ...source,
      translations: { fr: { title: 'Autre', summary: 'Résumé' } },
    })
    await expect(publishCourse([changed], io())).rejects.toThrow(
      'Course "script-course" already exists with different content. No changes were made.',
    )
  })

  it('extends a published course and reports missing or conflicting courses', async () => {
    const source = course('script-extend')
    await publishCourse([await json('extend.json', source)], io())
    const extended = await json(
      'extended.json',
      course('script-extend', [lesson('first'), lesson('second')]),
    )
    const streams = io()
    await publishCourse([extended, '--extend'], streams)
    expect(streams.stdout.text).toBe('Published: script-extend\n')
    expect(
      await database.curriculum.getPublishedLesson(
        'script-extend',
        'basics',
        'second',
        new Date(),
      ),
    ).toMatchObject({ position: 1 })

    const conflict = await json(
      'extend-conflict.json',
      course('script-extend', [lesson('first', 'Changé'), lesson('second')]),
    )
    await expect(publishCourse([conflict, '--extend'], io())).rejects.toThrow(
      'Course "script-extend" extension changes existing content or order. No changes were made.',
    )
    const missing = await json('extend-missing.json', course('script-absent'))
    await expect(publishCourse([missing, '--extend'], io())).rejects.toThrow(
      'Course "script-absent" does not exist. Publish it first.',
    )
  })

  it('revises lesson texts from the previous source', async () => {
    const previous = await json('revise-base.json', course('script-revise'))
    await publishCourse([previous], io())
    const next = await json(
      'revise-next.json',
      course('script-revise', [lesson('first', 'Résumé révisé')]),
    )
    const streams = io()
    await publishCourse([next, '--revise-from', previous], streams)
    expect(streams.stdout.text).toBe('Published: script-revise\n')
    expect(
      await database.curriculum.getPublishedLesson(
        'script-revise',
        'basics',
        'first',
        new Date(),
      ),
    ).toMatchObject({ translations: [{ summary: 'Résumé révisé' }] })

    await expect(
      publishCourse([previous, '--revise-from', previous], io()),
    ).rejects.toThrow(
      'Course "script-revise" revision conflicts with the current version or changes lesson structure. No changes were made.',
    )
    const absent = await json('revise-absent.json', course('script-gone'))
    await expect(
      publishCourse([absent, '--revise-from', absent], io()),
    ).rejects.toThrow('Course "script-gone" does not exist. Publish it first.')
  })
})

describe('content:publish-exercise', () => {
  const text = {
    prompt: 'Quelle forme ?',
    choices: { a: 'Cercle', b: 'Carré', c: 'Triangle' },
    explanation: 'Une esquisse fermée.',
  }
  const exercise: ExerciseSource = { correct: 'a', fr: text }

  it.each([
    ['missing arguments', ['freecad', 'discovery', 'first-sketch']],
    ['an invalid slug', ['FreeCAD', 'discovery', 'first-sketch', 'x.json']],
  ])('rejects %s', async (_name, argv) => {
    await expect(publishExercise(argv, io())).rejects.toThrow()
  })

  it('publishes an exercise once and refuses different content', async () => {
    await publishCourse(
      [await json('exercise-course.json', course('quiz'))],
      io(),
    )
    const path = await json('exercise.json', exercise)
    for (let attempt = 0; attempt < 2; attempt++) {
      const streams = io()
      await publishExercise(['quiz', 'basics', 'first', path], streams)
      expect(streams.stdout.text).toBe(
        'Published exercise: quiz/basics/first\n',
      )
    }
    const changed = await json('exercise-changed.json', {
      ...exercise,
      correct: 'b',
    })
    await expect(
      publishExercise(['quiz', 'basics', 'first', changed], io()),
    ).rejects.toThrow(
      'An exercise already exists with different content. No changes were made.',
    )
    await expect(
      publishExercise(['quiz', 'basics', 'missing', path], io()),
    ).rejects.toThrow('Published lesson not found.')
  })
})
