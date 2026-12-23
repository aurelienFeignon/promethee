import { isDeepStrictEqual } from 'node:util'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import { slugSchema, exerciseSourceSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { environment } from '../config.js'

/** Publishes the exercise of a lesson; throws when nothing may change. */
export async function publishExercise(
  argv: string[],
  io: { stdout: { write(text: string): unknown }; databaseUrl: string },
) {
  const [course, module, slug, filename] = z
    .tuple([slugSchema, slugSchema, slugSchema, z.string().min(1)])
    .parse(argv)
  const source = exerciseSourceSchema.parse(
    JSON.parse(
      await readFile(
        resolve(import.meta.dirname, '../../../..', filename),
        'utf8',
      ),
    ),
  )
  const database = await createDatabase(io.databaseUrl)
  try {
    const lesson = await database.curriculum.getPublishedLesson(
      course,
      module,
      slug,
      new Date(),
    )
    if (!lesson) throw new Error('Published lesson not found.')
    const previous = await database.curriculum.publishExercise(
      lesson.id,
      source,
    )
    if (
      !isDeepStrictEqual(exerciseSourceSchema.parse(previous.source), source)
    ) {
      throw new Error(
        'An exercise already exists with different content. No changes were made.',
      )
    }
    io.stdout.write(`Published exercise: ${course}/${module}/${slug}\n`)
  } finally {
    await database.close()
  }
}

// The CLI entry point only wires the process streams to the tested function.
/* v8 ignore next */
if (import.meta.main)
  await publishExercise(process.argv.slice(2), {
    stdout: process.stdout,
    databaseUrl: environment.DATABASE_URL,
  })
