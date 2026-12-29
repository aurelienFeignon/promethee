import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import {
  courseSourceSchema,
  workshopPrivilegeCodes,
} from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { createApp } from '../../app'
import { migratedDatabaseUrl } from '../../test/harness'

it('publishes immutable bilingual content and requires a session to read it', async () => {
  const root = fileURLToPath(new URL('../../../../../', import.meta.url))
  const folder = await mkdtemp(join(tmpdir(), 'promethee-curriculum-'))
  const url = await migratedDatabaseUrl(folder)
  const run = (args: string[]) =>
    execFileSync('pnpm', args, {
      cwd: root,
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    })
  try {
    const expansionPath = 'content/freecad/course.json'
    const expanded = courseSourceSchema.parse(
      JSON.parse(
        await readFile(join(root, 'content/freecad/course.json'), 'utf8'),
      ),
    )
    // revision.json and reordered.json, written next to it, name the figures of the course.
    await cp(join(root, 'content/freecad/figures'), join(folder, 'figures'), {
      recursive: true,
    })
    const source = structuredClone(expanded)
    source.modules = source.modules.slice(0, 1)
    source.modules[0]!.lessons = source.modules[0]!.lessons.slice(0, 1)
    const initial = join(folder, 'initial.json')
    await writeFile(initial, JSON.stringify(source))
    run(['content:publish', initial])
    run(['content:publish', initial])
    source.translations.fr.title = 'Conflicting title'
    const changed = join(folder, 'changed.json')
    await writeFile(changed, JSON.stringify(source))
    expect(() => run(['content:publish', changed])).toThrow(
      /already exists with different content/,
    )
    expect(() => run(['content:publish', changed, '--extend'])).toThrow(
      /extension changes existing content or order/,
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
        accounts: db.accounts,
        curriculum: db.curriculum,
        origins: new Set(['http://localhost:5173']),
      },
    })
    try {
      const catalog = '/api/v1/paths'
      expect((await app.inject(catalog)).statusCode).toBe(401)
      // A child as the migration leaves a former learner: linked, with
      // every workshop privilege.
      const guardian = await db.auth.createAccount({
        email: 'guardian-curriculum-test@example.com',
        displayName: 'Guardian',
        role: 'PARENT',
        passwordHash: 'unused',
      })
      await db.accounts.createActive(
        {
          role: 'CHILD',
          username: 'curriculum-test',
          guardianId: guardian.id,
          birth: null,
          grants: workshopPrivilegeCodes,
        },
        { displayName: 'Test', passwordHash: 'unused', householdId: null },
        new Date(),
      )
      const tester = (await db.auth.findAccount({
        username: 'curriculum-test',
      }))!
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
      const rewardsUrl = '/api/v1/me/rewards'
      expect((await app.inject(rewardsUrl)).statusCode).toBe(401)
      expect((await get(rewardsUrl)).json()).toMatchObject({
        lessons: 0,
        points: 0,
      })
      const skillsUrl = '/api/v1/me/skills'
      expect((await app.inject(skillsUrl)).statusCode).toBe(401)
      const pendingSkills = await get(skillsUrl)
      expect(pendingSkills.headers['content-language']).toBe('en')
      expect(pendingSkills.json()).toMatchObject([
        {
          skill: 'freecad-first-sketch',
          badge: 'first-sketch',
          level: 'NOT_STARTED',
          earnedAt: null,
          evidence: { title: 'Create your first sketch', locale: 'en' },
        },
      ])
      const completionUrl = catalog + '/freecad' + lessonUrl + '/completion'
      expect((await get(completionUrl)).json()).toEqual({ completedAt: null })
      const complete = (origin: string) =>
        app.inject({
          method: 'POST',
          url: completionUrl,
          headers: { cookie: 'promethee_session=' + token, origin },
        })
      expect((await complete('https://elsewhere.example')).statusCode).toBe(403)
      const [saved, repeated] = await Promise.all([
        complete('http://localhost:5173'),
        complete('http://localhost:5173'),
      ])
      expect(saved.statusCode).toBe(200)
      expect(repeated.statusCode).toBe(200)
      expect(repeated.json()).toEqual(saved.json())
      expect(saved.json().completedAt).toEqual(expect.any(String))
      const rewards = await get(rewardsUrl)
      expect(rewards.headers['cache-control']).toBe('no-store')
      expect(rewards.json()).toMatchObject({
        lessons: 1,
        points: 10,
        badges: expect.arrayContaining([
          {
            id: 'first-lesson',
            goal: 1,
            current: 1,
            earnedAt: saved.json().completedAt,
          },
          { id: 'freecad-discovery', goal: 2, current: 1, earnedAt: null },
        ]),
      })
      expect((await get(completionUrl)).json()).toEqual(saved.json())
      const other = await db.auth.createAccount({
        email: 'other-curriculum-test@example.com',
        displayName: 'Other',
        role: 'PARENT',
        passwordHash: 'unused',
        isOperator: true,
      })
      const otherToken = 'd'.repeat(64)
      await db.auth.createSession(
        other.id,
        createHash('sha256').update(otherToken).digest('hex'),
        new Date(Date.now() + 60_000),
        new Date(),
      )
      const otherRewards = await app.inject({
        url: rewardsUrl,
        headers: { cookie: 'promethee_session=' + otherToken },
      })
      expect(otherRewards.json()).toMatchObject({ lessons: 0, points: 0 })
      const reviewsUrl = '/api/v1/skills/first-sketch/practical-reviews'
      const getCandidates = (reviewerToken: string) =>
        app.inject({
          url: reviewsUrl,
          headers: { cookie: 'promethee_session=' + reviewerToken },
        })
      const review = (
        learnerId: string,
        reviewerToken: string,
        observed = true,
        origin = 'http://localhost:5173',
        stage?: 'MASTERY',
      ) =>
        app.inject({
          method: 'POST',
          url: reviewsUrl + '/' + learnerId,
          headers: { cookie: 'promethee_session=' + reviewerToken, origin },
          payload: { observed, stage },
        })
      expect((await getCandidates(token)).statusCode).toBe(403)
      expect((await getCandidates(otherToken)).json()).toEqual([])
      expect((await review(tester.id, otherToken)).statusCode).toBe(403)
      const otherStatus = await app.inject({
        url: completionUrl,
        headers: { cookie: 'promethee_session=' + otherToken },
      })
      expect(otherStatus.json()).toEqual({ completedAt: null })
      expect((await get(skillsUrl)).json()).toMatchObject([
        { level: 'DISCOVERY', earnedAt: saved.json().completedAt },
      ])
      const otherSkills = await app.inject({
        url: skillsUrl,
        headers: { cookie: 'promethee_session=' + otherToken },
      })
      expect(otherSkills.json()).toMatchObject([
        { level: 'NOT_STARTED', earnedAt: null, evidence: { locale: 'fr' } },
      ])
      const historyUrl = '/api/v1/me/learning-history'
      expect((await app.inject(historyUrl)).statusCode).toBe(401)
      const history = await get(historyUrl)
      expect(history.headers['content-language']).toBe('en')
      expect(history.headers['cache-control']).toBe('no-store')
      expect(history.json()).toEqual({
        entries: [
          {
            title: 'Create your first sketch',
            locale: 'en',
            courseSlug: 'freecad',
            moduleSlug: 'discovery',
            lessonSlug: 'first-sketch',
            completedAt: saved.json().completedAt,
            realization: null,
          },
        ],
        hasMore: false,
      })
      expect((await get(historyUrl + '?page=2')).json()).toEqual({
        entries: [],
        hasMore: false,
      })
      expect((await get(historyUrl + '?page=0')).statusCode).toBe(400)
      const otherHistory = await app.inject({
        url: historyUrl,
        headers: { cookie: 'promethee_session=' + otherToken },
      })
      expect(otherHistory.json()).toEqual({ entries: [], hasMore: false })
      const bookmarkUrl = catalog + '/freecad' + lessonUrl + '/bookmark'
      const save = (step: number) =>
        app.inject({
          method: 'POST',
          url: bookmarkUrl,
          headers: {
            cookie: 'promethee_session=' + token,
            origin: 'http://localhost:5173',
          },
          payload: { step },
        })
      expect((await get(bookmarkUrl)).json()).toEqual({
        step: null,
        furthestStep: null,
      })
      expect((await save(6)).statusCode).toBe(400)
      expect((await save(2)).json()).toEqual({ step: 2, furthestStep: 2 })
      expect((await save(4)).json()).toEqual({ step: 4, furthestStep: 4 })
      // Going back moves the bookmark but keeps the furthest step reached.
      expect((await save(3)).json()).toEqual({ step: 3, furthestStep: 4 })
      expect((await get(bookmarkUrl)).json()).toEqual({
        step: 3,
        furthestStep: 4,
      })
      const otherBookmark = await app.inject({
        url: bookmarkUrl,
        headers: { cookie: 'promethee_session=' + otherToken },
      })
      expect(otherBookmark.json()).toEqual({ step: null, furthestStep: null })
      const exerciseUrl = catalog + '/freecad' + lessonUrl + '/exercise'
      expect((await get(exerciseUrl)).json()).toBeNull()
      const publishExercise = [
        'content:publish-exercise',
        'freecad',
        'discovery',
        'first-sketch',
        'content/freecad/first-sketch-exercise.json',
      ]
      run(publishExercise)
      run(publishExercise)
      const first = await get(exerciseUrl)
      expect(first.statusCode).toBe(200)
      expect(first.headers['content-language']).toBe('en')
      expect(first.json()).toEqual({
        prompt: expect.any(String),
        choices: {
          a: expect.any(String),
          b: expect.any(String),
          c: expect.any(String),
        },
        locale: 'en',
        result: null,
      })
      const answer = (selected: string, origin = 'http://localhost:5173') =>
        app.inject({
          method: 'POST',
          url: exerciseUrl,
          headers: {
            cookie: 'promethee_session=' + token,
            origin,
            'accept-language': 'en',
          },
          payload: { selected },
        })
      expect((await answer('b', 'https://elsewhere.example')).statusCode).toBe(
        403,
      )
      expect((await answer('d')).statusCode).toBe(400)
      expect((await answer('a')).json()).toMatchObject({
        selected: 'a',
        correct: false,
      })
      const correct = (await answer('b')).json()
      expect(correct).toMatchObject({ selected: 'b', correct: true })
      expect((await get(exerciseUrl)).json().result).toEqual(correct)
      const practiced = (await get(skillsUrl)).json()[0]
      expect(practiced).toMatchObject({
        level: 'GUIDED_PRACTICE',
        exerciseAvailable: true,
        exercisePassedAt: expect.any(String),
      })
      expect((await answer('c')).json()).toMatchObject({ correct: false })
      expect((await get(exerciseUrl)).json().result).toMatchObject({
        selected: 'c',
        correct: false,
      })
      expect((await get(skillsUrl)).json()[0]).toEqual(practiced)
      await answer('b')
      expect((await get(skillsUrl)).json()[0]).toEqual(practiced)
      expect((await getCandidates(otherToken)).json()).toEqual([
        {
          id: tester.id,
          displayName: 'Test',
          reviewedAt: null,
          masteredAt: null,
        },
      ])
      expect((await review(tester.id, token)).statusCode).toBe(403)
      expect((await review(other.id, otherToken)).statusCode).toBe(403)
      expect((await review(tester.id, otherToken, false)).statusCode).toBe(400)
      expect(
        (await review(tester.id, otherToken, true, 'https://elsewhere.example'))
          .statusCode,
      ).toBe(403)
      const assessMastery = (reviewer = otherToken) =>
        review(tester.id, reviewer, true, 'http://localhost:5173', 'MASTERY')
      expect((await assessMastery()).statusCode).toBe(403)
      const approval = await review(tester.id, otherToken)
      expect(approval.statusCode).toBe(200)
      expect((await review(tester.id, otherToken)).json()).toEqual(
        approval.json(),
      )
      expect((await get(skillsUrl)).json()[0]).toMatchObject({
        level: 'AUTONOMY',
        reviewedAt: approval.json().reviewedAt,
      })
      expect((await getCandidates(otherToken)).json()).toEqual([
        {
          id: tester.id,
          displayName: 'Test',
          reviewedAt: approval.json().reviewedAt,
          masteredAt: null,
        },
      ])
      expect((await assessMastery(token)).statusCode).toBe(403)
      const mastery = await assessMastery()
      expect(mastery.statusCode).toBe(200)
      expect(mastery.json()).toEqual({
        reviewedAt: approval.json().reviewedAt,
        masteredAt: expect.any(String),
      })
      expect((await assessMastery()).json()).toEqual(mastery.json())
      expect((await get(skillsUrl)).json()[0]).toMatchObject({
        level: 'MASTERY',
        ...mastery.json(),
      })
      const otherExercise = await app.inject({
        url: exerciseUrl,
        headers: { cookie: 'promethee_session=' + otherToken },
      })
      expect(otherExercise.json()).toMatchObject({ locale: 'fr', result: null })
      const originalSkill = (await get(skillsUrl)).json()
      const originalHistory = (await get(historyUrl)).json()
      expect(() => run(['content:publish', expansionPath])).toThrow(
        /already exists with different content/,
      )
      run(['content:publish', expansionPath, '--extend'])
      run(['content:publish', expansionPath, '--extend'])
      const after = (await get(catalog + '/freecad')).json()
      expect(
        after.modules.map(
          ({
            slug,
            lessons,
          }: {
            slug: string
            lessons: { slug: string }[]
          }) => [slug, lessons.map((entry) => entry.slug)],
        ),
      ).toEqual([
        ['discovery', ['first-sketch', 'check-constraints']],
        ['solids', ['first-pad', 'export-part']],
        ['precision', ['circle-diameter', 'through-hole', 'locate-hole']],
        ['parametric-design', ['edit-feature-tree', 'finish-edges']],
        ['capstone', ['plan-plate', 'build-plate', 'validate-plate']],
      ])
      expect((await get(catalog + '/freecad' + lessonUrl)).json()).toEqual(
        lesson.json(),
      )
      expect((await get(skillsUrl)).json()).toEqual(originalSkill)
      expect((await get(historyUrl)).json()).toEqual(originalHistory)
      expect((await get(exerciseUrl)).json().result).toEqual(correct)
      const revised = structuredClone(expanded)
      revised.modules[0]!.lessons[0]!.translations.en!.steps[0]!.instruction +=
        '\n\nReview the axes before drawing.'
      const revisionPath = join(folder, 'revision.json')
      await writeFile(revisionPath, JSON.stringify(revised))
      expect(() =>
        run(['content:publish', revisionPath, '--revise-from', initial]),
      ).toThrow(/revision conflicts/)
      run(['content:publish', revisionPath, '--revise-from', expansionPath])
      run(['content:publish', revisionPath, '--revise-from', expansionPath])
      const editedLesson = await get(catalog + '/freecad' + lessonUrl)
      expect(editedLesson.json().steps[0].instruction).toContain(
        'Review the axes before drawing.',
      )
      expect((await get(completionUrl)).json()).toEqual(saved.json())
      expect((await get(bookmarkUrl)).json()).toEqual({
        step: 3,
        furthestStep: 4,
      })
      expect((await get(historyUrl)).json()).toEqual(originalHistory)
      expect((await get(exerciseUrl)).json().result).toEqual(correct)
      expect((await get(skillsUrl)).json()).toEqual(originalSkill)
      revised.modules[0]!.lessons[0]!.translations.en!.steps.reverse()
      const reordered = join(folder, 'reordered.json')
      await writeFile(reordered, JSON.stringify(revised))
      expect(() =>
        run(['content:publish', reordered, '--revise-from', revisionPath]),
      ).toThrow(/changes lesson structure/)
      const secondLesson = await app.inject({
        method: 'POST',
        url:
          catalog +
          '/freecad/modules/discovery/lessons/check-constraints/completion',
        headers: {
          cookie: 'promethee_session=' + token,
          origin: 'http://localhost:5173',
        },
      })
      expect(secondLesson.statusCode).toBe(200)
      expect((await get(rewardsUrl)).json()).toMatchObject({
        lessons: 2,
        points: 20,
        badges: expect.arrayContaining([
          {
            id: 'freecad-discovery',
            goal: 2,
            current: 2,
            earnedAt: secondLesson.json().completedAt,
          },
          { id: 'freecad-course', goal: 12, current: 2, earnedAt: null },
        ]),
      })
    } finally {
      await app.close()
      await db.close()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 45_000)
