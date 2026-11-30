import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { courseSourceSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { createApp } from '../../app'

it('publishes immutable bilingual content and requires a session to read it', async () => {
  const root = fileURLToPath(new URL('../../../../../', import.meta.url))
  const folder = await mkdtemp(join(tmpdir(), 'promethee-curriculum-'))
  const url = pathToFileURL(join(folder, 'test.db')).href
  const run = (args: string[]) =>
    execFileSync('pnpm', args, {
      cwd: root,
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    })
  try {
    run(['db:migrate'])
    run(['content:publish', 'content/freecad/course.json'])
    run(['content:publish', 'content/freecad/course.json'])
    const source = courseSourceSchema.parse(
      JSON.parse(
        await readFile(join(root, 'content/freecad/course.json'), 'utf8'),
      ),
    )
    source.translations.fr.title = 'Conflicting title'
    const changed = join(folder, 'changed.json')
    await writeFile(changed, JSON.stringify(source))
    expect(() => run(['content:publish', changed])).toThrow(
      /already exists with different content/,
    )
    const frenchLesson = source.modules[0]!.lessons[0]!
    delete frenchLesson.translations.en
    source.slug = 'fallback'
    await writeFile(changed, JSON.stringify(source))
    run(['content:publish', changed])

    const db = await createDatabase(url)
    const app = await createApp({
      checkDatabase: db.check,
      auth: {
        repository: db.auth,
        curriculum: db.curriculum,
        origins: new Set(),
      },
    })
    try {
      const catalog = '/api/v1/paths'
      expect((await app.inject(catalog)).statusCode).toBe(401)
      const tester = await db.auth.createAccount({
        username: 'curriculum-test',
        displayName: 'Test',
        role: 'LEARNER',
        passwordHash: 'unused',
      })
      const token = 'c'.repeat(64)
      await db.auth.createSession(
        tester.id,
        createHash('sha256').update(token).digest('hex'),
        new Date(Date.now() + 60_000),
        new Date(),
      )
      const get = (url: string) =>
        app.inject({
          url,
          headers: {
            cookie: 'promethee_session=' + token,
            'accept-language': 'en',
          },
        })
      const list = await get(catalog)
      expect(list.json()).toHaveLength(2)
      expect(list.headers['content-language']).toBe('en')
      const course = await get(catalog + '/freecad')
      expect(course.json()).toMatchObject({
        title: '3D Design — FreeCAD',
        modules: [{ slug: 'discovery' }],
      })
      const lessonUrl = '/modules/discovery/lessons/first-sketch'
      const lesson = await get(catalog + '/freecad' + lessonUrl)
      expect(lesson.json()).toMatchObject({
        title: 'Create your first sketch',
        locale: 'en',
        minutes: 20,
      })
      const fallback = await get(catalog + '/fallback' + lessonUrl)
      expect(fallback.headers['content-language']).toBe('fr')
      expect(fallback.json()).toMatchObject({
        locale: 'fr',
        title: 'Créer sa première esquisse',
      })
      expect(
        (await get(catalog + '/fallback')).headers['content-language'],
      ).toBe('en, fr')
      expect((await get(catalog + '/missing' + lessonUrl)).statusCode).toBe(404)
      expect(list.headers['cache-control']).toBe('no-store')
    } finally {
      await app.close()
      await db.close()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 25_000)
