import { readFile } from 'node:fs/promises'
import { stepTextSchema } from '@promethee/contracts'
import { checkSvgFigure } from '@promethee/contracts/svg-figure'
import { expect, it } from 'vitest'
import { createHarness } from '../../test/harness'
import { repoPath } from '../../scripts/cli.js'
import { publishRepoCourse } from '../../scripts/repo-course.js'

const fixture = 'tests/e2e/fixtures/figure-course'
const lessonUrl =
  '/api/v1/paths/figure-test/modules/figures/lessons/read-a-plate'

it('serves the figure of a step in the language of the lesson, and no key without one', async () => {
  const harness = await createHarness((database) => ({
    curriculum: database.curriculum,
  }))
  try {
    await publishRepoCourse(
      harness.database.curriculum,
      `${fixture}/course.json`,
    )
    const { cookie } = await harness.signIn('CHILD')
    const read = async (language: string) =>
      (
        await harness.app.inject({
          url: lessonUrl,
          headers: { cookie, 'accept-language': language },
        })
      ).json()
    // The form written again at publication, never the file as it is.
    const stored = async (file: string) =>
      checkSvgFigure(await readFile(repoPath(`${fixture}/${file}`), 'utf8')).svg

    const french = await read('fr')
    expect(french.steps[0]).toStrictEqual({
      title: 'Observer le schéma',
      instruction: expect.any(String),
      figure: {
        svg: await stored('figures/plate.svg'),
        alt: 'Plaque rectangulaire de 40 mm de long et 25 mm de large, cotes en bleu.',
      },
    })
    // Without a figure, the step is the one served before the figures:
    // the strict schema of the APKs already installed reads it.
    expect(Object.keys(french.steps[1])).toEqual(['title', 'instruction'])
    expect(stepTextSchema.safeParse(french.steps[1]).success).toBe(true)

    // The English text shows its own drawing, whose words are English.
    const english = await read('en')
    expect(english.steps[0].figure).toStrictEqual({
      svg: await stored('figures/plate-en.svg'),
      alt: 'Rectangular plate 40 mm long and 25 mm wide, dimensions in blue.',
    })
    expect(english.steps[1]).not.toHaveProperty('figure')
  } finally {
    await harness.close()
  }
})
