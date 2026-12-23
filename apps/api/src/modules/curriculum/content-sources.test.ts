import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { courseSourceSchema } from '@promethee/contracts'
import { describe, expect, it } from 'vitest'

const contentRoot = fileURLToPath(
  new URL('../../../../../content/', import.meta.url),
)
const folders = (await readdir(contentRoot, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)

describe('provided course sources', () => {
  it.each(folders)('validates content/%s/course.json', async (folder) => {
    const source = courseSourceSchema.parse(
      JSON.parse(
        await readFile(join(contentRoot, folder, 'course.json'), 'utf8'),
      ),
    )

    expect(source.slug).toBe(folder)
    for (const { lessons } of source.modules) {
      for (const { translations } of lessons) {
        expect(translations.en?.steps).toHaveLength(
          translations.fr.steps.length,
        )
      }
    }
  })

  it('describes the 3D printer start course for learners aged 10 and over', async () => {
    const source = courseSourceSchema.parse(
      JSON.parse(
        await readFile(
          join(contentRoot, '3d-printer-start', 'course.json'),
          'utf8',
        ),
      ),
    )
    const lessons = source.modules.flatMap(({ lessons }) => lessons)

    expect(source.audience).toEqual({ minAge: 10 })
    expect(lessons.map(({ slug }) => slug)).toContain('workshop-rules')
    expect(Math.max(...lessons.map(({ minutes }) => minutes))).toBeLessThan(21)
    for (const { translations } of lessons) {
      const steps = translations.fr.steps
      expect(steps.some(({ title }) => title.startsWith('Sécurité'))).toBe(true)
      expect(steps.at(-1)?.instruction).toMatch(/^Résultat attendu\./)
    }
  })
})
