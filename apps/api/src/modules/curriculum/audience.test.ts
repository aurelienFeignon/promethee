import type { CourseSource } from '@promethee/contracts'
import { courseDigest } from '@promethee/database'
import { expect, it } from 'vitest'
import { createHarness } from '../../test/harness'

function course(slug: string, audience?: CourseSource['audience']) {
  const source: CourseSource = {
    slug,
    translations: { fr: { title: `Parcours ${slug}`, summary: 'Résumé' } },
    modules: [
      {
        slug: 'basics',
        translations: { fr: { title: 'Bases' } },
        lessons: [
          {
            slug: 'first',
            minutes: 10,
            translations: {
              fr: {
                title: 'Leçon',
                summary: 'Résumé',
                steps: [{ title: 'Étape', instruction: 'Faire.' }],
              },
            },
          },
        ],
      },
    ],
  }
  return audience ? { ...source, audience } : source
}

it('exposes the audience of each course in the catalog and on its page', async () => {
  const harness = await createHarness((database) => ({
    curriculum: database.curriculum,
  }))
  try {
    for (const source of [
      course('ranged', { minAge: 9, maxAge: 12 }),
      course('open', { minAge: 10 }),
      course('unrated'),
    ])
      await harness.database.curriculum.publish(source, courseDigest(source))
    const { cookie } = await harness.signIn('LEARNER')
    const get = (url: string) =>
      harness.app.inject({ url: '/api/v1' + url, headers: { cookie } })

    expect(
      (await get('/paths'))
        .json<{ slug: string; audience: unknown }[]>()
        .map(({ slug, audience }) => ({ slug, audience })),
    ).toEqual([
      { slug: 'open', audience: { minAge: 10, maxAge: null } },
      { slug: 'ranged', audience: { minAge: 9, maxAge: 12 } },
      { slug: 'unrated', audience: null },
    ])
    expect((await get('/paths/ranged')).json()).toMatchObject({
      slug: 'ranged',
      audience: { minAge: 9, maxAge: 12 },
    })
    expect((await get('/paths/unrated')).json()).toMatchObject({
      audience: null,
    })
  } finally {
    await harness.close()
  }
})
