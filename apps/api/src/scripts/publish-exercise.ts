import { isDeepStrictEqual } from 'node:util'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import { slugSchema, exerciseSourceSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { environment } from '../config.js'

const [course, module, slug, filename] = z
  .tuple([slugSchema, slugSchema, slugSchema, z.string().min(1)])
  .parse(process.argv.slice(2))
const source = exerciseSourceSchema.parse(
  JSON.parse(
    await readFile(
      resolve(import.meta.dirname, '../../../..', filename),
      'utf8',
    ),
  ),
)
const database = await createDatabase(environment.DATABASE_URL)
try {
  const lesson = await database.curriculum.getPublishedLesson(
    course,
    module,
    slug,
    new Date(),
  )
  if (!lesson) throw new Error('Published lesson not found.')
  const previous = await database.curriculum.publishExercise(lesson.id, source)
  if (!isDeepStrictEqual(exerciseSourceSchema.parse(previous.source), source)) {
    throw new Error(
      'An exercise already exists with different content. No changes were made.',
    )
  }
  process.stdout.write(`Published exercise: ${course}/${module}/${slug}\n`)
} finally {
  await database.close()
}
