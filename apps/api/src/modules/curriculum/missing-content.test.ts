import { randomUUID } from 'node:crypto'
import { courseDigest } from '@promethee/database'
import type { CourseSource } from '@promethee/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, origin } from '../../test/harness'

let harness: Awaited<ReturnType<typeof createHarness>>
let learner: string
let admin: string
let hideTranslations = false

const source: CourseSource = {
  slug: 'available',
  translations: { fr: { title: 'Disponible', summary: 'Résumé' } },
  modules: [
    {
      slug: 'basics',
      translations: { fr: { title: 'Bases' } },
      lessons: [
        {
          slug: 'first',
          minutes: 5,
          translations: {
            fr: {
              title: 'Première',
              summary: 'Résumé',
              steps: [{ title: 'Étape', instruction: 'Faire.' }],
            },
          },
        },
      ],
    },
  ],
}

beforeAll(async () => {
  harness = await createHarness((database) => ({
    curriculum: {
      ...database.curriculum,
      getPublished: (async (slug, now) => {
        const course = await database.curriculum.getPublished(slug, now)
        return course && hideTranslations
          ? { ...course, translations: [] }
          : course
      }) as typeof database.curriculum.getPublished,
    },
  }))
  // The first-sketch lesson stays unpublished: only another course exists.
  await harness.database.curriculum.publish(source, courseDigest(source))
  learner = (await harness.signIn('CHILD')).cookie
  admin = (await harness.signIn('PARENT')).cookie
})

afterAll(() => harness?.close())

function send(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  cookie = learner,
  payload?: object,
) {
  return harness.app.inject({
    method,
    url: '/api/v1' + url,
    headers: { cookie, origin },
    payload,
  })
}

describe('unknown lessons', () => {
  const lessons = [
    '/paths/missing/modules/basics/lessons/first',
    '/paths/available/modules/missing/lessons/first',
    '/paths/available/modules/basics/lessons/missing',
  ]
  const endpoints = [
    ['GET', '/completion', undefined],
    ['POST', '/completion', undefined],
    ['GET', '/realization', undefined],
    ['PUT', '/realization', { artifactId: randomUUID() }],
    ['DELETE', '/realization', undefined],
    ['GET', '/bookmark', undefined],
    ['POST', '/bookmark', { step: 1 }],
    ['GET', '/exercise', undefined],
    ['POST', '/exercise', { selected: 'a' }],
    ['GET', '/quiz', undefined],
    ['POST', '/quiz/attempts', { answers: ['a', 'a', 'a'] }],
  ] as const

  it.each(
    lessons.flatMap((lesson) =>
      endpoints.map(([method, suffix, payload]) => ({
        method,
        url: lesson + suffix,
        payload,
      })),
    ),
  )('$method $url returns 404', async ({ method, url, payload }) => {
    const response = await send(method, url, learner, payload)
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })

  it('returns 404 for an unknown course', async () => {
    const response = await send('GET', '/paths/missing')
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })

  it('returns 404 when answering a lesson without exercise', async () => {
    const response = await send(
      'POST',
      '/paths/available/modules/basics/lessons/first/exercise',
      learner,
      { selected: 'a' },
    )
    expect(response.statusCode).toBe(404)
  })
})

describe('unpublished first-sketch skill', () => {
  it('lists no skills', async () => {
    const response = await send('GET', '/me/skills')
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([])
  })

  it('lists no practical review candidates', async () => {
    const response = await send(
      'GET',
      '/skills/first-sketch/practical-reviews',
      admin,
    )
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([])
  })

  it('refuses to record a practical review', async () => {
    const response = await send(
      'POST',
      `/skills/first-sketch/practical-reviews/${randomUUID()}`,
      admin,
      { observed: true },
    )
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } })
  })
})

describe('corrupted content', () => {
  it('answers a generic internal error without details', async () => {
    hideTranslations = true
    try {
      const response = await send('GET', '/paths/available')
      expect(response.statusCode).toBe(500)
      expect(response.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } })
    } finally {
      hideTranslations = false
    }
    expect((await send('GET', '/paths/available')).statusCode).toBe(200)
  })
})
