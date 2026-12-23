import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { slugSchema, exerciseSourceSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { readRepoJson, runCli, type ScriptIo } from './cli.js'

/** Publishes the exercise of a lesson; throws when nothing may change. */
export async function publishExercise(
  argv: string[],
  io: Pick<ScriptIo, 'stdout' | 'databaseUrl'>,
) {
  const [course, module, slug, filename] = z
    .tuple([slugSchema, slugSchema, slugSchema, z.string().min(1)])
    .parse(argv)
  const source = await readRepoJson(filename, exerciseSourceSchema)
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

await runCli(import.meta, publishExercise)
