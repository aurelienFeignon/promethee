import { readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { courseSourceSchema } from '@promethee/contracts'
import { describe, expect, it } from 'vitest'
import { readRepoJson } from '../../scripts/cli.js'

const folders = (
  await readdir(
    fileURLToPath(new URL('../../../../../content/', import.meta.url)),
    {
      withFileTypes: true,
    },
  )
)
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)

describe('provided course sources', () => {
  it.each(folders)('validates content/%s/course.json', async (folder) => {
    const source = await readRepoJson(
      `content/${folder}/course.json`,
      courseSourceSchema,
    )
    const lessons = source.modules.flatMap(({ lessons }) => lessons)

    expect(source.slug).toBe(folder)
    // The schema checks matching step counts; provided courses must also ship English.
    expect(lessons.filter(({ translations }) => !translations.en)).toEqual([])
  })
})

describe('3d-printer-start safety frame', () => {
  it('keeps a safety step and a checkable result in every short lesson', async () => {
    const source = await readRepoJson(
      'content/3d-printer-start/course.json',
      courseSourceSchema,
    )
    const lessons = source.modules.flatMap(({ lessons }) => lessons)

    expect(source.audience).toEqual({ minAge: 10 })
    expect(lessons[0]?.slug).toBe('workshop-rules')
    for (const { slug, minutes, translations } of lessons) {
      const steps = translations.fr.steps
      expect(minutes, slug).toBeLessThanOrEqual(20)
      expect(
        steps.some(({ title }) => title.startsWith('Sécurité')),
        slug,
      ).toBe(true)
      expect(steps.at(-1)?.instruction, slug).toMatch(/^Résultat attendu\./)
    }
  })
})
