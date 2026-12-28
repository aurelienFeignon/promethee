import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Readable } from 'node:stream'
import type {
  CourseSource,
  ExerciseSource,
  QuizSource,
} from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { verifyPassword } from '../modules/auth/password.js'
import { migratedDatabaseUrl } from '../test/harness.js'
import { checkFigures } from './check-figures.js'
import { createUser } from './create-user.js'
import { publishCourse } from './publish-course.js'
import { publishExercise } from './publish-exercise.js'
import { publishQuiz } from './publish-quiz.js'
import { setUserEmail } from './set-user-email.js'
import { setUserBirth } from './set-user-birth.js'
import { linkChild } from './link-child.js'
import { setOperator } from './set-operator.js'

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
    expect(second.stderr.text).toBe(
      'An operator already exists. Transfer the flag with pnpm user:set-operator.\n',
    )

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

describe('after a migration without ADMIN', () => {
  /** A base of its own, holding the given accounts. */
  async function base(
    name: string,
    accounts: {
      username: string
      householdId: string
      role?: 'CHILD' | 'PARENT'
    }[],
  ) {
    const own = await mkdtemp(join(folder, `${name}-`))
    const url = await migratedDatabaseUrl(own)
    const opened = await createDatabase(url)
    try {
      for (const { username, householdId, role = 'CHILD' } of accounts)
        await opened.auth.createAccount({
          username,
          displayName: username,
          role,
          passwordHash: 'unused',
          householdId,
        })
    } finally {
      await opened.close()
    }
    return url
  }

  it('gives the operator the household of the migrated children, then links them', async () => {
    const databaseUrl = await base('no-admin', [
      { username: 'zoe', householdId: 'household-1' },
      { username: 'tim', householdId: 'household-1' },
    ])
    const streams = { ...io('correct horse battery'), databaseUrl }
    expect(
      await createUser(
        ['PARENT', 'first@example.com', 'First', '--operator'],
        streams,
      ),
    ).toBe(0)
    const opened = await createDatabase(databaseUrl)
    try {
      expect(
        await opened.auth.findAccount({ email: 'first@example.com' }),
      ).toMatchObject({ isOperator: true, householdId: 'household-1' })
      const link = { ...io(), databaseUrl }
      expect(
        await linkChild(['zoe', '--guardian', 'first@example.com'], link),
      ).toBe(0)
      expect(link.stdout.text).toBe(
        'Child linked. Its parent opens its privileges in « Famille et droits ».\n',
      )
      const zoe = await opened.auth.findAccount({ username: 'zoe' })
      expect(zoe).toMatchObject({
        guardians: [{ guardianId: expect.any(String) }],
        privileges: [],
      })
      // The link opens nothing and journals nothing.
      expect(await opened.accounts.journal(zoe!.id, 0, 10)).toEqual([])
    } finally {
      await opened.close()
    }
  })

  it('refuses to choose between several households', async () => {
    const databaseUrl = await base('two-households', [
      { username: 'zoe', householdId: 'household-1' },
      { username: 'tim', householdId: 'household-2' },
    ])
    const streams = { ...io('correct horse battery'), databaseUrl }
    expect(
      await createUser(
        ['PARENT', 'first@example.com', 'First', '--operator'],
        streams,
      ),
    ).toBe(1)
    expect(streams.stderr.text).toBe(
      'Several households exist: the operator cannot choose one.\n',
    )
  })
})

describe('user:link-child', () => {
  it.each([
    ['missing arguments', ['zoe']],
    ['a missing flag', ['zoe', 'papa@example.com']],
    ['an invalid email', ['zoe', '--guardian', 'nope']],
  ])('prints the usage for %s', async (_name, argv) => {
    const streams = io()
    expect(await linkChild(argv, streams)).toBe(1)
    expect(streams.stderr.text).toBe(
      'Usage: pnpm user:link-child username --guardian email\n',
    )
  })

  it('links a second parent once, up to two', async () => {
    const third = io('correct horse battery')
    expect(
      await createUser(['PARENT', 'link-third@example.com', 'Third'], third),
    ).toBe(0)
    const fourth = io('correct horse battery')
    expect(
      await createUser(['PARENT', 'link-fourth@example.com', 'Fourth'], fourth),
    ).toBe(0)
    const kid = io('correct horse battery')
    expect(
      await createUser(
        ['CHILD', 'link-kid', 'Kid', '--guardian', 'papa@example.com'],
        kid,
      ),
    ).toBe(0)
    const run = async (argv: string[]) => {
      const streams = io()
      return [await linkChild(argv, streams), streams.stderr.text] as const
    }
    expect(
      await run(['link-kid', '--guardian', 'link-third@example.com']),
    ).toEqual([0, ''])
    expect(
      await run(['link-kid', '--guardian', 'link-third@example.com']),
    ).toEqual([1, 'The child is already linked to this adult.\n'])
    expect(
      await run(['link-kid', '--guardian', 'link-fourth@example.com']),
    ).toEqual([1, 'The child already has two guardians.\n'])
    expect(
      await run(['nobody', '--guardian', 'link-fourth@example.com']),
    ).toEqual([1, 'No claimed child has this identifier.\n'])
    expect(await run(['link-kid', '--guardian', 'ghost@example.com'])).toEqual([
      1,
      'The guardian must be an approved adult.\n',
    ])
  })

  it('reports a database without the migration', async () => {
    const streams = {
      ...io(),
      databaseUrl: pathToFileURL(join(folder, 'unmigrated-link.db')).href,
    }
    expect(
      await linkChild(['zoe', '--guardian', 'papa@example.com'], streams),
    ).toBe(1)
    expect(streams.stderr.text).toBe(
      'Could not link the child. Check the migration.\n',
    )
  })
})

describe('user:set-operator', () => {
  it('transfers the flag to an approved adult only', async () => {
    const usage = io()
    expect(await setOperator([], usage)).toBe(1)
    expect(usage.stderr.text).toBe('Usage: pnpm user:set-operator email\n')
    const unknown = io()
    expect(await setOperator(['ghost@example.com'], unknown)).toBe(1)
    expect(unknown.stderr.text).toBe(
      'The operator must be an approved adult.\n',
    )
    const streams = io()
    expect(await setOperator(['maman@example.com'], streams)).toBe(0)
    expect(streams.stdout.text).toBe('Operator updated.\n')
    expect(
      await database.auth.findAccount({ email: 'maman@example.com' }),
    ).toMatchObject({ isOperator: true })
    expect(
      await database.auth.findAccount({ email: 'papa@example.com' }),
    ).toMatchObject({ isOperator: false })
    // Back to the first operator, for the tests that follow.
    expect(await setOperator(['papa@example.com'], io())).toBe(0)
  })

  it('reports a database without the migration', async () => {
    const streams = {
      ...io(),
      databaseUrl: pathToFileURL(join(folder, 'unmigrated-operator.db')).href,
    }
    expect(await setOperator(['papa@example.com'], streams)).toBe(1)
    expect(streams.stderr.text).toBe(
      'Could not change the operator. Check the migration.\n',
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
    // A child account stops at 17, as the sign-up (childAgeRange).
    ['an age of 18', '2008-12'],
    ['an age over 18', '2007-12'],
  ])('rejects %s before reading the password', async (_name, born) => {
    const streams = io('correct horse battery')
    expect(await createUser(child('invalid-born', born), streams, now)).toBe(1)
    expect(streams.stderr.text).toBe(
      'Birth month must be a past YYYY-MM giving an age from 3 to 17.\n',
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
      'Birth month must be a past YYYY-MM giving an age from 3 to 17.\n',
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
      role: 'PARENT',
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

  it('refuses an email to a child', async () => {
    const child = await database.auth.createAccount({
      displayName: 'Enfant',
      role: 'CHILD',
      passwordHash: 'unused',
    })
    const streams = io()
    expect(
      await setUserEmail([child.username, 'kid@example.com'], streams),
    ).toBe(1)
    expect(streams.stderr.text).toBe('A child account has no email.\n')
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

describe('content:publish with figures', () => {
  const svg = (label: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 25"><text x="2" y="12">${label}</text></svg>`
  const alt = 'Plaque de 40 sur 25 mm, vue de dessus.'

  /** A course folder: its JSON and its `figures/` SVG files. */
  async function courseFolder(
    name: string,
    source: CourseSource,
    figures: Record<string, string | Uint8Array> = {},
  ) {
    const own = join(folder, name)
    await mkdir(join(own, 'figures'), { recursive: true })
    for (const [file, content] of Object.entries(figures))
      await writeFile(join(own, file), content)
    const path = join(own, 'course.json')
    await writeFile(path, JSON.stringify(source))
    return path
  }

  function illustrated(slug: string, file = 'figures/plate.svg') {
    const source = course(slug)
    source.modules[0]!.lessons[0]!.translations.fr.steps[0]!.figure = {
      file,
      alt,
    }
    return source
  }

  const figuresOf = async (slug: string) =>
    (
      await database.curriculum.getLessonReading(
        slug,
        'basics',
        'first',
        'fr',
        new Date(),
      )
    )?.translations[0]?.figures

  it('publishes the SVG written again with its step, then replays without change', async () => {
    // The declaration and the blanks around the root are not stored.
    const path = await courseFolder('figured', illustrated('script-figure'), {
      'figures/plate.svg': `<?xml version="1.0" encoding="UTF-8"?>\n${svg('40 mm')}\n`,
    })
    for (let attempt = 0; attempt < 2; attempt++)
      await publishCourse([path], io())
    expect(await figuresOf('script-figure')).toEqual([
      { step: 1, alt, svg: svg('40 mm') },
    ])

    // A redrawn figure is different content: the digest covers the SVG.
    await writeFile(join(folder, 'figured', 'figures/plate.svg'), svg('41 mm'))
    await expect(publishCourse([path], io())).rejects.toThrow(
      'Course "script-figure" already exists with different content. No changes were made.',
    )
    expect(await figuresOf('script-figure')).toEqual([
      { step: 1, alt, svg: svg('40 mm') },
    ])
  })

  it('illustrates a published course, then redraws its figure, by revision', async () => {
    const plain = await courseFolder('plain', course('script-illustrate'))
    await publishCourse([plain], io())
    const path = await courseFolder(
      'illustrate',
      illustrated('script-illustrate'),
      { 'figures/plate.svg': svg('avant') },
    )
    await publishCourse([path, '--revise-from', plain], io())
    expect(await figuresOf('script-illustrate')).toEqual([
      { step: 1, alt, svg: svg('avant') },
    ])

    // The base is the JSON of the last publication: its SVG comes from
    // the database, so the file may change in place.
    const base = await json(
      'illustrate-base.json',
      illustrated('script-illustrate'),
    )
    await writeFile(
      join(folder, 'illustrate', 'figures/plate.svg'),
      svg('après'),
    )
    await publishCourse([path, '--revise-from', base], io())
    await publishCourse([path, '--revise-from', base], io())
    expect(await figuresOf('script-illustrate')).toEqual([
      { step: 1, alt, svg: svg('après') },
    ])

    await publishCourse([plain, '--revise-from', base], io())
    expect(await figuresOf('script-illustrate')).toEqual([])
  })

  it('checks the figures of a course without publishing it', async () => {
    const path = await courseFolder('checked', illustrated('script-checked'), {
      'figures/plate.svg': svg('40 mm'),
    })
    const streams = io()
    await checkFigures([path], streams)
    expect(streams.stdout.text).toBe(
      'Checked: figures/plate.svg\nFigures ready: script-checked\n',
    )
    expect(await figuresOf('script-checked')).toBeUndefined()
    await expect(checkFigures([], io())).rejects.toThrow(
      'Usage: pnpm content:check-figures path/to/course.json',
    )
    await expect(checkFigures([path, 'more'], io())).rejects.toThrow('Usage')
  })

  it.each([
    ['a missing file', {}, 'ENOENT'],
    [
      'a refused SVG',
      {
        'figures/plate.svg':
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><script/></svg>',
      },
      'Figure "figures/plate.svg" is refused: The element <script> is refused.',
    ],
    [
      'a file that is not UTF-8',
      { 'figures/plate.svg': Uint8Array.of(0x3c, 0xff, 0x3e) },
      'Figure "figures/plate.svg" is not UTF-8 text.',
    ],
  ])('refuses %s before writing anything', async (name, figures, message) => {
    const slug = `script-refused-${name.length}`
    const path = await courseFolder(slug, illustrated(slug), figures)
    await expect(publishCourse([path], io())).rejects.toThrow(message)
    expect(await figuresOf(slug)).toBeUndefined()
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

describe('content:publish-quiz', () => {
  const text = {
    prompt: 'Quelle forme ?',
    choices: { a: 'Cercle', b: 'Carré', c: 'Triangle' },
    explanation: 'Une esquisse fermée.',
  }
  const quiz = (correct: 'a' | 'b'): QuizSource => ({
    module: 'basics',
    lesson: 'first',
    questions: [0, 1, 2].map(() => ({ correct, fr: text, en: text })),
  })

  it.each([
    ['missing arguments', ['quizzes']],
    ['an invalid slug', ['Quizzes', 'x.json']],
  ])('rejects %s', async (_name, argv) => {
    await expect(publishQuiz(argv, io())).rejects.toThrow()
  })

  it('publishes a quiz once, refuses another one, and revises it on demand', async () => {
    await publishCourse(
      [await json('quiz-course.json', course('quizzes'))],
      io(),
    )
    const path = await json('quiz.json', quiz('a'))
    for (let attempt = 0; attempt < 2; attempt++) {
      const streams = io()
      await publishQuiz(['quizzes', path], streams)
      expect(streams.stdout.text).toBe('Published quiz: quizzes/basics/first\n')
    }
    const lesson = await database.curriculum.findPublishedLessonId(
      'quizzes',
      'basics',
      'first',
      new Date(),
    )
    const learner = await database.auth.createAccount({
      email: 'quiz-script@example.com',
      displayName: 'Quiz',
      role: 'PARENT',
      passwordHash: 'unused',
    })
    await database.curriculum.saveQuizAttempt(
      lesson!.id,
      learner.id,
      { answers: ['a', 'a', 'a'] },
      true,
    )
    const changed = await json('quiz-changed.json', quiz('b'))
    await expect(publishQuiz(['quizzes', changed], io())).rejects.toThrow(
      'A quiz already exists with different content. No changes were made; use --revise to replace it.',
    )
    const streams = io()
    await publishQuiz(['quizzes', changed, '--revise'], streams)
    expect(streams.stdout.text).toBe('Published quiz: quizzes/basics/first\n')
    // The revision keeps the results: the quiz passed stays passed.
    expect(await database.curriculum.getQuiz(lesson!.id, learner.id)).toEqual({
      source: quiz('b'),
      results: [{ lastAnswers: ['a', 'a', 'a'], passedAt: expect.any(Date) }],
    })
    const elsewhere = await json('quiz-missing.json', {
      ...quiz('a'),
      lesson: 'missing',
    })
    await expect(publishQuiz(['quizzes', elsewhere], io())).rejects.toThrow(
      'Published lesson not found.',
    )
  })
})
