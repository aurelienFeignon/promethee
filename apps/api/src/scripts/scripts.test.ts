import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Readable } from 'node:stream'
import type { CourseSource, ExerciseSource } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { verifyPassword } from '../modules/auth/password.js'
import { migratedDatabaseUrl } from '../test/harness.js'
import { createUser } from './create-user.js'
import { publishCourse } from './publish-course.js'
import { publishExercise } from './publish-exercise.js'
import { setUserEmail } from './set-user-email.js'
import { setUserBirth } from './set-user-birth.js'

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
  databaseUrl = await migratedDatabaseUrl(folder)
  database = await createDatabase(databaseUrl)
})

afterAll(async () => {
  await database?.close()
  await rm(folder, { recursive: true, force: true })
})

describe('user:create', () => {
  const usage =
    'Usage: pnpm user:create PARENT email "Display name" [--operator] | CHILD username "Display name" --guardian email [--born YYYY-MM] [--grant all] (password on stdin)\n'

  it.each([
    ['missing arguments', ['PARENT', 'admin@example.com']],
    ['an unknown role', ['ADMIN', 'admin@example.com', 'Admin']],
    ['an invalid email', ['PARENT', 'not-an-email', 'Admin']],
    ['a blank display name', ['PARENT', 'admin@example.com', '  ']],
    [
      'a birth month for an adult',
      ['PARENT', 'admin@example.com', 'Admin', '--born', '2015-06'],
    ],
    ['a child without guardian', ['CHILD', 'kid', 'Kid']],
    [
      'an invalid username',
      ['CHILD', 'kid@example.com', 'Kid', '--guardian', 'papa@example.com'],
    ],
    [
      'a birth month without value',
      ['CHILD', 'kid', 'Kid', '--guardian', 'papa@example.com', '--born'],
    ],
    [
      'a repeated option',
      [
        'CHILD',
        'kid',
        'Kid',
        '--guardian',
        'a@example.com',
        '--guardian',
        'b@example.com',
      ],
    ],
    [
      'an unknown option',
      ['CHILD', 'kid', 'Kid', '--guardian', 'papa@example.com', '--age', '11'],
    ],
    [
      'a partial grant',
      [
        'CHILD',
        'kid',
        'Kid',
        '--guardian',
        'papa@example.com',
        '--grant',
        'courses.read',
      ],
    ],
  ])('prints the usage for %s', async (_name, argv) => {
    const streams = io('a long enough password')
    expect(await createUser(argv, streams)).toBe(1)
    expect(streams.stderr.text).toBe(usage)
    expect(streams.stdout.text).toBe('')
  })

  it('refuses an interactive terminal instead of echoing the password', async () => {
    const streams = io('', true)
    expect(
      await createUser(['PARENT', 'tty@example.com', 'Admin'], streams),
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
      await createUser(['PARENT', 'weak@example.com', 'Weak'], streams),
    ).toBe(1)
    expect(streams.stderr.text).toBe(
      'Password must be 12 to 256 characters with no line break.\n',
    )
    expect(
      await database.auth.findAccount({ email: 'weak@example.com' }),
    ).toBeNull()
  })

  it('creates the operator once, then adults of its household', async () => {
    const early = io('correct horse battery')
    expect(
      await createUser(['PARENT', 'early@example.com', 'Early'], early),
    ).toBe(1)
    expect(early.stderr.text).toBe(
      'Create the operator first with --operator.\n',
    )

    const streams = io('correct horse battery')
    expect(
      await createUser(
        ['PARENT', ' Papa@Example.com ', ' Papa ', '--operator'],
        streams,
      ),
    ).toBe(0)
    expect(streams.stdout.text).toBe('Account created.\n')
    const account = await database.auth.findAccount({
      email: 'papa@example.com',
    })
    expect(account).toMatchObject({
      role: 'PARENT',
      displayName: 'Papa',
      status: 'ACTIVE',
      isOperator: true,
    })
    expect(account!.passwordHash).not.toContain('correct horse battery')
    expect(
      await verifyPassword('correct horse battery', account!.passwordHash),
    ).toBe(true)

    const second = io('another long password')
    expect(
      await createUser(
        ['PARENT', 'other@example.com', 'Other', '--operator'],
        second,
      ),
    ).toBe(1)
    expect(second.stderr.text).toBe('An operator already exists.\n')

    const adult = io('another long password')
    expect(
      await createUser(['PARENT', 'maman@example.com', 'Maman'], adult),
    ).toBe(0)
    expect(
      await database.auth.findAccount({ email: 'maman@example.com' }),
    ).toMatchObject({
      status: 'ACTIVE',
      isOperator: false,
      householdId: account!.householdId,
    })

    const again = io('another long password')
    expect(
      await createUser(['PARENT', 'papa@example.com', 'Other'], again),
    ).toBe(1)
    expect(again.stderr.text).toBe(
      'Could not create the account. Check the email or username availability.\n',
    )
  })

  it('links a child to an approved adult, without privileges unless granted', async () => {
    const unknown = io('correct horse battery')
    expect(
      await createUser(
        ['CHILD', 'orphan', 'Orphan', '--guardian', 'nobody@example.com'],
        unknown,
      ),
    ).toBe(1)
    expect(unknown.stderr.text).toBe(
      'The guardian must be an approved adult.\n',
    )
    const closed = io('correct horse battery')
    expect(
      await createUser(
        ['CHILD', 'closed', 'Closed', '--guardian', 'papa@example.com'],
        closed,
      ),
    ).toBe(0)
    const child = await database.auth.findAccount({ username: 'closed' })
    expect(child).toMatchObject({
      role: 'CHILD',
      status: 'ACTIVE',
      privileges: [],
      guardians: [{ guardianId: expect.any(String) }],
    })
    const open = io('correct horse battery')
    expect(
      await createUser(
        [
          'CHILD',
          'open',
          'Open',
          '--guardian',
          'papa@example.com',
          '--grant',
          'all',
        ],
        open,
      ),
    ).toBe(0)
    expect(
      (await database.auth.findAccount({ username: 'open' }))!.privileges,
    ).toHaveLength(13)
  })
  it('reports a database without the migration', async () => {
    const streams = {
      ...io('correct horse battery'),
      databaseUrl: pathToFileURL(join(folder, 'unmigrated-create.db')).href,
    }
    expect(
      await createUser(['PARENT', 'none@example.com', 'None'], streams),
    ).toBe(1)
    expect(streams.stderr.text).toBe(
      'Could not create the account. Check the migration.\n',
    )
  })
})

describe('user:create --born', () => {
  const now = new Date('2026-12-23T12:00:00Z')
  const columns = async (username: string) => {
    const account = await database.auth.findAccount({ username })
    return account && { year: account.birthYear, month: account.birthMonth }
  }
  const child = (username: string, born: string) => [
    'CHILD',
    username,
    'Kid',
    '--born',
    born,
    '--guardian',
    'papa@example.com',
  ]

  it('stores the birth month of a child', async () => {
    const streams = io('correct horse battery')
    expect(await createUser(child('born', '2015-06'), streams, now)).toBe(0)
    expect(streams.stdout.text).toBe('Account created.\n')
    expect(await columns('born')).toEqual({ year: 2015, month: 6 })
  })

  it.each([
    ['a day', '2015-06-12'],
    ['an invalid month', '2015-13'],
    ['a future month', '2027-01'],
    ['an age under 3', '2024-01'],
    ['an age over 18', '2007-12'],
  ])('rejects %s before reading the password', async (_name, born) => {
    const streams = io('correct horse battery')
    expect(await createUser(child('invalid-born', born), streams, now)).toBe(1)
    expect(streams.stderr.text).toBe(
      'Birth month must be a past YYYY-MM giving an age from 3 to 18.\n',
    )
    expect(await columns('invalid-born')).toBeNull()
  })
})

describe('user:set-birth', () => {
  const now = new Date('2026-12-23T12:00:00Z')
  const usage = 'Usage: pnpm user:set-birth username YYYY-MM|none\n'
  async function account(role: 'PARENT' | 'CHILD' = 'CHILD') {
    return database.auth.createAccount({
      email: `${randomUUID()}@example.com`,
      displayName: 'Birth',
      role,
      passwordHash: 'unused',
    })
  }
  it.each([
    ['missing arguments', ['louve']],
    ['an invalid username', ['-bad', '2015-06']],
    ['extra arguments', ['louve', '2015-06', 'more']],
  ])('prints the usage for %s', async (_name, argv) => {
    const streams = io()
    expect(await setUserBirth(argv, streams, now)).toBe(1)
    expect(streams.stderr.text).toBe(usage)
  })

  it('sets then removes the birth month of a learner', async () => {
    const learner = await account()
    const streams = io()
    expect(
      await setUserBirth([learner.username, '2014-09'], streams, now),
    ).toBe(0)
    expect(streams.stdout.text).toBe('Account birth month updated.\n')
    const saved = await database.auth.listProfiles()
    expect(saved.find(({ id }) => id === learner.id)).toMatchObject({
      birthYear: 2014,
      birthMonth: 9,
    })

    const cleared = io()
    expect(await setUserBirth([learner.username, 'none'], cleared, now)).toBe(0)
    expect(cleared.stdout.text).toBe('Account birth month removed.\n')
    expect(
      (await database.auth.listProfiles()).find(({ id }) => id === learner.id),
    ).toMatchObject({ birthYear: null, birthMonth: null })
  })

  it('rejects an invalid birth month without touching the account', async () => {
    const learner = await account()
    const streams = io()
    expect(
      await setUserBirth([learner.username, '2025-01'], streams, now),
    ).toBe(1)
    expect(streams.stderr.text).toBe(
      'Birth month must be a past YYYY-MM giving an age from 3 to 18.\n',
    )
  })

  it('reports an unknown account', async () => {
    const streams = io()
    expect(await setUserBirth(['ghost', '2015-06'], streams, now)).toBe(1)
    expect(streams.stderr.text).toBe('Account not found.\n')
  })

  it('refuses a birth month for an admin account', async () => {
    const admin = await account('PARENT')
    const streams = io()
    expect(await setUserBirth([admin.username, '2015-06'], streams, now)).toBe(
      1,
    )
    expect(streams.stderr.text).toBe(
      'Only a child account has a birth month.\n',
    )
  })

  it('reports a database without the migration', async () => {
    const streams = {
      ...io(),
      databaseUrl: pathToFileURL(join(folder, 'unmigrated.db')).href,
    }
    expect(await setUserBirth(['louve', 'none'], streams, now)).toBe(1)
    expect(streams.stderr.text).toBe(
      'Could not update the birth month. Check the migration.\n',
    )
  })
})

describe('user:set-email', () => {
  async function account(email: string) {
    return database.auth.createAccount({
      email,
      displayName: 'Mail',
      role: 'CHILD',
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
    expect(
      await database.auth.findAccount({ email: 'new@example.com' }),
    ).toMatchObject({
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
    expect(
      await database.auth.findAccount({ email: 'free@example.com' }),
    ).not.toBeNull()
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
