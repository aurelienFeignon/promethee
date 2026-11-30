import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { courseSourceSchema } from '@promethee/contracts'
import { courseDigest, createDatabase } from '@promethee/database'
import { environment } from '../config.js'

const [filename, ...rest] = process.argv.slice(2)
const extend = rest.length === 1 && rest[0] === '--extend'
const previousFilename =
  rest.length === 2 && rest[0] === '--revise-from' ? rest[1] : undefined
if (!filename || (rest.length && !extend && !previousFilename))
  throw new Error(
    'Usage: pnpm content:publish path/to/course.json [--extend | --revise-from previous.json]',
  )

async function readSource(path: string) {
  return courseSourceSchema.parse(
    JSON.parse(
      await readFile(resolve(import.meta.dirname, '../../../..', path), 'utf8'),
    ),
  )
}
const source = await readSource(filename)
const previous = previousFilename
  ? await readSource(previousFilename)
  : undefined
const database = await createDatabase(environment.DATABASE_URL)
try {
  if (previous) {
    const result = await database.curriculum.reviseLessons(source, previous)
    if (result === 'missing')
      throw new Error(
        `Course "${source.slug}" does not exist. Publish it first.`,
      )
    if (result === 'conflict')
      throw new Error(
        `Course "${source.slug}" revision conflicts with the current version or changes lesson structure. No changes were made.`,
      )
  } else if (extend) {
    const result = await database.curriculum.extend(source)
    if (result === 'missing')
      throw new Error(
        `Course "${source.slug}" does not exist. Publish it first.`,
      )
    if (result === 'conflict')
      throw new Error(
        `Course "${source.slug}" extension changes existing content or order. No changes were made.`,
      )
  } else {
    const sourceDigest = courseDigest(source)
    const published = await database.curriculum.publish(source, sourceDigest)
    if (published.sourceDigest !== sourceDigest) {
      throw new Error(
        `Course "${source.slug}" already exists with different content. No changes were made.`,
      )
    }
  }
  process.stdout.write(`Published: ${source.slug}\n`)
} finally {
  await database.close()
}
