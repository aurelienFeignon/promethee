import { setTimeout as sleep } from 'node:timers/promises'
import { describe, expect, it } from 'vitest'
import type { CourseSource } from '@promethee/contracts'
import { courseDigest } from '@promethee/database'
import { createHarness, origin } from '../../test/harness'
import { findResume, summarizeProgress } from './progress'

function lessonSource(slug: string, steps: number, english = true) {
  const text = (language: string) => ({
    title: `${language} ${slug}`,
    summary: `${language} summary of ${slug}`,
    steps: Array.from({ length: steps }, (_, index) => ({
      title: `${language} step ${index + 1}`,
      instruction: `${language} instruction ${index + 1}`,
    })),
  })
  return {
    slug,
    minutes: 15,
    translations: english
      ? { fr: text('FR'), en: text('EN') }
      : { fr: text('FR') },
  }
}

const alpha: CourseSource = {
  slug: 'alpha',
  translations: {
    fr: { title: 'Parcours alpha', summary: 'Résumé alpha' },
    en: { title: 'Alpha path', summary: 'Alpha summary' },
  },
  modules: [
    {
      slug: 'first',
      translations: { fr: { title: 'Premier' }, en: { title: 'First' } },
      lessons: [lessonSource('one', 2), lessonSource('two', 3)],
    },
    {
      slug: 'second',
      translations: { fr: { title: 'Second' }, en: { title: 'Second EN' } },
      lessons: [lessonSource('three', 4)],
    },
  ],
}

const beta: CourseSource = {
  slug: 'beta',
  translations: { fr: { title: 'Parcours bêta', summary: 'Résumé bêta' } },
  modules: [
    {
      slug: 'only',
      translations: { fr: { title: 'Unique' } },
      lessons: [lessonSource('solo', 2, false)],
    },
  ],
}

function notStarted(slug: string, totalLessons: number) {
  return { slug, completedLessons: 0, totalLessons, status: 'NOT_STARTED' }
}

it('reports the progress and the lesson to resume of the signed-in learner only', async () => {
  const harness = await createHarness((database) => ({
    curriculum: database.curriculum,
  }))
  const { app, database } = harness
  try {
    for (const source of [alpha, beta])
      await database.curriculum.publish(source, courseDigest(source))
    const learner = (await harness.signIn('LEARNER')).cookie
    const admin = (await harness.signIn('ADMIN')).cookie
    const get = (url: string, cookie?: string) =>
      app.inject({
        url: '/api/v1/me/' + url,
        headers: { 'accept-language': 'en', ...(cookie && { cookie }) },
      })
    const progress = async (cookie = learner) =>
      (await get('progress', cookie)).json<{
        courses: { slug: string }[]
      }>()
    const resume = async (cookie = learner) =>
      (await get('resume', cookie)).json<{ resume: unknown }>().resume
    const lesson = (course: string, module: string, slug: string) =>
      `/api/v1/paths/${course}/modules/${module}/lessons/${slug}`
    const complete = (path: string, cookie = learner) =>
      app.inject({
        method: 'POST',
        url: path + '/completion',
        headers: { cookie, origin },
      })
    const bookmark = (path: string, step: number, cookie = learner) =>
      app.inject({
        method: 'POST',
        url: path + '/bookmark',
        headers: { cookie, origin },
        payload: { step },
      })
    const one = lesson('alpha', 'first', 'one')
    const two = lesson('alpha', 'first', 'two')
    const three = lesson('alpha', 'second', 'three')
    const solo = lesson('beta', 'only', 'solo')

    expect((await get('progress')).statusCode).toBe(401)
    expect((await get('resume')).statusCode).toBe(401)
    const empty = {
      courses: [
        {
          ...notStarted('alpha', 3),
          modules: [notStarted('first', 2), notStarted('second', 1)],
        },
        {
          ...notStarted('beta', 1),
          modules: [notStarted('only', 1)],
        },
      ],
    }
    expect(await progress()).toEqual(empty)
    expect(await resume()).toBeNull()

    expect((await complete(one)).statusCode).toBe(200)
    const started = await progress()
    expect(started.courses[0]).toMatchObject({
      completedLessons: 1,
      totalLessons: 3,
      status: 'IN_PROGRESS',
      modules: [
        { slug: 'first', completedLessons: 1, status: 'IN_PROGRESS' },
        notStarted('second', 1),
      ],
    })
    const next = await get('resume', learner)
    expect(next.headers['content-language']).toBe('en')
    expect(next.json()).toEqual({
      resume: {
        step: null,
        course: { slug: 'alpha', title: 'Alpha path', locale: 'en' },
        module: { slug: 'first', title: 'First', locale: 'en' },
        lesson: {
          slug: 'two',
          title: 'EN two',
          locale: 'en',
          minutes: 15,
          stepCount: 3,
        },
      },
    })

    // A bookmark makes the course started and wins over the next lesson.
    expect((await bookmark(solo, 1)).statusCode).toBe(200)
    expect((await progress()).courses[1]).toMatchObject({
      completedLessons: 0,
      status: 'IN_PROGRESS',
      modules: [{ slug: 'only', status: 'IN_PROGRESS' }],
    })
    const fallback = await get('resume', learner)
    expect(fallback.headers['content-language']).toBe('fr')
    expect(fallback.json()).toMatchObject({
      resume: {
        step: 1,
        course: { slug: 'beta', title: 'Parcours bêta', locale: 'fr' },
        lesson: { slug: 'solo', title: 'FR solo', stepCount: 2 },
      },
    })

    await sleep(5)
    await bookmark(three, 2)
    expect(await resume()).toMatchObject({
      step: 2,
      lesson: { slug: 'three' },
    })
    // A completed lesson is no longer resumed. The older bookmark of beta
    // gives way to alpha, where the latest activity happened.
    await sleep(5)
    await complete(three)
    expect(await resume()).toMatchObject({
      step: null,
      lesson: { slug: 'two' },
    })
    await sleep(5)
    await complete(solo)
    const done = await progress()
    expect(done.courses[1]).toMatchObject({
      completedLessons: 1,
      totalLessons: 1,
      status: 'COMPLETED',
      modules: [{ slug: 'only', status: 'COMPLETED' }],
    })
    // Beta is the latest active course but has nothing left: alpha follows.
    expect(await resume()).toMatchObject({
      lesson: { slug: 'two' },
    })

    // Another account sees none of it and does not change it.
    expect(await progress(admin)).toEqual(empty)
    expect(await resume(admin)).toBeNull()
    await bookmark(two, 3, admin)
    expect(await resume(admin)).toMatchObject({
      step: 3,
      lesson: { slug: 'two' },
    })
    expect(await resume()).toMatchObject({ step: null })

    // A revision keeps the lessons; an extension adds to the totals.
    const revised = structuredClone(alpha)
    revised.modules[0]!.lessons[0]!.translations.fr.summary = 'Résumé révisé'
    expect(await database.curriculum.reviseLessons(revised, alpha)).toBe(
      'revised',
    )
    expect((await progress()).courses[0]).toMatchObject({
      completedLessons: 2,
      totalLessons: 3,
    })
    const extended = structuredClone(revised)
    extended.modules[1]!.lessons.push(lessonSource('four', 1))
    expect(await database.curriculum.extend(extended)).toBe('extended')
    expect((await progress()).courses[0]).toMatchObject({
      completedLessons: 2,
      totalLessons: 4,
      status: 'IN_PROGRESS',
      modules: [
        { slug: 'first', completedLessons: 1, totalLessons: 2 },
        {
          slug: 'second',
          completedLessons: 1,
          totalLessons: 2,
          status: 'IN_PROGRESS',
        },
      ],
    })
    await complete(two)
    await complete(lesson('alpha', 'second', 'four'))
    expect((await progress()).courses[0]).toMatchObject({
      completedLessons: 4,
      status: 'COMPLETED',
    })
    expect(await resume()).toBeNull()
  } finally {
    await harness.close()
  }
})

it('counts the French steps of the resumed lesson and stays within them', async () => {
  const harness = await createHarness((database) => ({
    curriculum: database.curriculum,
  }))
  const { app, database } = harness
  try {
    // Stored data that the source contract would refuse: the English text
    // has fewer steps than the French one the bookmark is checked against.
    const uneven = structuredClone(beta)
    const solo = uneven.modules[0]!.lessons[0]!
    solo.translations.fr.steps = lessonSource('solo', 4).translations.fr.steps
    solo.translations.en = lessonSource('solo', 2).translations.en
    await database.curriculum.publish(uneven, courseDigest(uneven))
    const learner = await harness.signIn('LEARNER')
    const lesson = await database.curriculum.findPublishedLessonId(
      'beta',
      'only',
      'solo',
      new Date(),
    )
    const resume = async () =>
      (
        await app.inject({
          url: '/api/v1/me/resume',
          headers: { cookie: learner.cookie, 'accept-language': 'en' },
        })
      ).json<{ resume: { step: number; lesson: { stepCount: number } } }>()
        .resume

    await database.curriculum.saveBookmark(learner.id, lesson!.id, 3)
    expect(await resume()).toMatchObject({
      step: 3,
      lesson: { locale: 'en', stepCount: 4 },
    })
    // A bookmark beyond the last step points to the last one.
    await database.curriculum.saveBookmark(learner.id, lesson!.id, 9)
    expect(await resume()).toMatchObject({
      step: 4,
      lesson: { stepCount: 4 },
    })
  } finally {
    await harness.close()
  }
})

it('resumes nothing when the chosen lesson disappears meanwhile', async () => {
  // The lesson can be withdrawn between the progress read and its texts.
  const harness = await createHarness((database) => ({
    curriculum: {
      ...database.curriculum,
      getResumeLesson: () => null as never,
    },
  }))
  const { app, database } = harness
  try {
    await database.curriculum.publish(beta, courseDigest(beta))
    const learner = await harness.signIn('LEARNER')
    const lesson = await database.curriculum.findPublishedLessonId(
      'beta',
      'only',
      'solo',
      new Date(),
    )
    await database.curriculum.saveBookmark(learner.id, lesson!.id, 1)
    const response = await app.inject({
      url: '/api/v1/me/resume',
      headers: { cookie: learner.cookie },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ resume: null })
  } finally {
    await harness.close()
  }
})

describe('progress rules', () => {
  type Lesson = Parameters<
    typeof summarizeProgress
  >[0][number]['modules'][number]['lessons'][number]
  const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute))
  function lesson(id: string, activity: Partial<Lesson> = {}): Lesson {
    return {
      id,
      slug: id,
      completions: [],
      bookmarks: [],
      exercise: null,
      ...activity,
    }
  }
  const course = (slug: string, lessons: Lesson[]) => ({
    slug,
    modules: [{ slug: 'module', lessons }],
  })

  it('counts an exercise answer as the latest activity of a started lesson', () => {
    const answered = lesson('quiz', {
      completions: [{ completedAt: at(1) }],
      exercise: { results: [{ answeredAt: at(9) }] },
    })
    const untouched = lesson('later', { exercise: { results: [] } })
    expect(
      summarizeProgress([
        course('quiz', [
          lesson('first', { exercise: { results: [{ answeredAt: at(3) }] } }),
          untouched,
        ]),
        course('done', [answered]),
      ]).courses.map(({ status }) => status),
    ).toEqual(['IN_PROGRESS', 'COMPLETED'])
    expect(
      findResume([
        course('quiz', [
          lesson('first', { exercise: { results: [{ answeredAt: at(3) }] } }),
          untouched,
        ]),
        course('done', [answered]),
      ]),
    ).toEqual({ lessonId: 'first', step: null })
  })

  it('prefers the course active since an older bookmark', () => {
    const done = lesson('done', { completions: [{ completedAt: at(5) }] })
    const next = lesson('next')
    const old = lesson('old', { bookmarks: [{ step: 2, updatedAt: at(1) }] })
    const legacy = lesson('legacy', {
      bookmarks: [{ step: 3, updatedAt: null }],
    })
    expect(findResume([course('a', [old]), course('b', [done, next])])).toEqual(
      { lessonId: 'next', step: null },
    )
    expect(
      findResume([course('a', [legacy]), course('b', [done, next])]),
    ).toEqual({ lessonId: 'next', step: null })
    // Nothing else is left: the undated bookmark is still offered.
    expect(findResume([course('a', [legacy]), course('b', [done])])).toEqual({
      lessonId: 'legacy',
      step: 3,
    })
    // The next lesson of the active course keeps its own bookmark.
    expect(findResume([course('b', [done, old])])).toEqual({
      lessonId: 'old',
      step: 2,
    })
  })

  it('resumes the bookmarked lesson of the active course before a skipped one', () => {
    const skipped = lesson('skipped')
    const working = lesson('working', {
      bookmarks: [{ step: 3, updatedAt: at(1) }],
      exercise: { results: [{ answeredAt: at(2) }] },
    })
    expect(findResume([course('a', [skipped, working])])).toEqual({
      lessonId: 'working',
      step: 3,
    })
    const later = lesson('later', { completions: [{ completedAt: at(4) }] })
    expect(findResume([course('a', [skipped, working, later])])).toEqual({
      lessonId: 'working',
      step: 3,
    })
    // Among several bookmarks of that course, the most recent one wins.
    const legacy = lesson('legacy', {
      bookmarks: [{ step: 1, updatedAt: null }],
    })
    expect(
      findResume([course('a', [skipped, legacy, working, later])]),
    ).toEqual({ lessonId: 'working', step: 3 })
  })

  it('follows the latest activity of the account', () => {
    // A more recent exercise answer beats an older bookmark.
    const old = lesson('x', { bookmarks: [{ step: 2, updatedAt: at(1) }] })
    const answered = lesson('y', {
      exercise: { results: [{ answeredAt: at(9) }] },
    })
    expect(findResume([course('a', [old, answered, lesson('z')])])).toEqual({
      lessonId: 'y',
      step: null,
    })
    // An undated bookmark loses to the skipped first lesson.
    const legacy = lesson('legacy', {
      bookmarks: [{ step: 1, updatedAt: null }],
    })
    const done = lesson('done', { completions: [{ completedAt: at(4) }] })
    expect(
      findResume([course('a', [lesson('skipped'), legacy, done])]),
    ).toEqual({ lessonId: 'skipped', step: null })
    // After moving on, the lesson following the last finished one comes next.
    const abandoned = lesson('l2', {
      bookmarks: [{ step: 1, updatedAt: at(1) }],
    })
    const finished = [2, 3, 4].map((minute) =>
      lesson(`l${minute + 1}`, { completions: [{ completedAt: at(minute) }] }),
    )
    expect(
      findResume([
        course('a', [lesson('l1'), abandoned, ...finished, lesson('l6')]),
      ]),
    ).toEqual({ lessonId: 'l6', step: null })
  })

  it('returns to a started lesson elsewhere once the latest course is finished', () => {
    const started = lesson('started', {
      bookmarks: [{ step: 2, updatedAt: at(1) }],
    })
    const last = lesson('last', { completions: [{ completedAt: at(5) }] })
    expect(findResume([course('a', [started]), course('b', [last])])).toEqual(
      expect.objectContaining({ lessonId: 'started', step: 2 }),
    )
  })

  it('keeps the lesson in progress when a finished lesson is reviewed', () => {
    const revisited = lesson('l1', {
      completions: [{ completedAt: at(1) }],
      bookmarks: [{ step: 2, updatedAt: at(3) }],
    })
    const elsewhere = lesson('x', {
      bookmarks: [{ step: 1, updatedAt: at(2) }],
    })
    expect(
      findResume([
        course('a', [revisited, lesson('l2')]),
        course('b', [elsewhere]),
      ]),
    ).toEqual({ lessonId: 'x', step: 1 })
  })

  it('ignores reviews of finished lessons when ranking courses', () => {
    const doneA = lesson('a1', { completions: [{ completedAt: at(5) }] })
    const reviewed = lesson('b1', {
      completions: [{ completedAt: at(1) }],
      bookmarks: [{ step: 1, updatedAt: at(6) }],
    })
    const doneC = lesson('c1', { completions: [{ completedAt: at(3) }] })
    expect(
      findResume([
        course('a', [doneA]),
        course('b', [reviewed, lesson('b2')]),
        course('c', [doneC, lesson('c2')]),
      ]),
    ).toEqual({ lessonId: 'c2', step: null })
  })

  it('places bookmarks saved before their date was recorded after dated ones', () => {
    const legacy = (id: string, step: number) =>
      lesson(id, { bookmarks: [{ step, updatedAt: null }] })
    expect(
      findResume([course('old', [legacy('a', 1), legacy('b', 2)])]),
    ).toEqual({ lessonId: 'a', step: 1 })
    expect(
      findResume([
        course('mixed', [
          legacy('a', 1),
          lesson('b', { bookmarks: [{ step: 2, updatedAt: at(2) }] }),
          lesson('c', { bookmarks: [{ step: 3, updatedAt: at(1) }] }),
          legacy('d', 4),
        ]),
      ]),
    ).toEqual({ lessonId: 'b', step: 2 })
  })
})
