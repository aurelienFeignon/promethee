import { readFile } from 'node:fs/promises'
import { expect, it } from 'vitest'
import { createHarness } from '../../test/harness'
import { repoPath } from '../../scripts/cli.js'
import { publishRepoCourse } from '../../scripts/repo-course.js'

const fixture = 'tests/e2e/fixtures/figure-course'
const lessonUrl =
  '/api/v1/paths/figure-test/modules/figures/lessons/read-a-plate'

it('serves each step with its figure in the language of the lesson, or null', async () => {
  const harness = await createHarness((database) => ({
    curriculum: database.curriculum,
  }))
  try {
    await publishRepoCourse(
      harness.database.curriculum,
      `${fixture}/course.json`,
    )
    const { cookie } = await harness.signIn('CHILD')
    const read = (language: string) =>
      harness.app.inject({
        url: lessonUrl,
        headers: { cookie, 'accept-language': language },
      })
    const svg = (file: string) =>
      readFile(repoPath(`${fixture}/${file}`), 'utf8')

    const french = await read('fr')
    expect(french.statusCode).toBe(200)
    expect(french.json().steps).toEqual([
      {
        title: 'Observer le schéma',
        instruction: expect.any(String),
        figure: {
          svg: await svg('figures/plate.svg'),
          alt: 'Plaque rectangulaire de 40 mm de long et 25 mm de large, cotes en bleu.',
        },
      },
      {
        title: 'Noter les cotes',
        instruction: expect.any(String),
        figure: null,
      },
    ])
    // The English text shows its own drawing, whose words are English.
    const english = await read('en')
    expect(english.json().steps[0].figure).toEqual({
      svg: await svg('figures/plate-en.svg'),
      alt: 'Rectangular plate 40 mm long and 25 mm wide, dimensions in blue.',
    })
    expect(english.json().steps[1].figure).toBeNull()
  } finally {
    await harness.close()
  }
})
