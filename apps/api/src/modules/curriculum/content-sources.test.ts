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
