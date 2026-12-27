import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { slugSchema, quizSourceSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { readRepoJson, runCli, type ScriptIo } from './cli.js'

/**
 * Publishes the quiz of a lesson (ADR 0006, « Précisions des quiz »): its
 * file names the module and the lesson. The same quiz again is accepted;
 * another one is refused unless `--revise` replaces it, keeping the
 * results: a quiz passed stays passed.
 */
export async function publishQuiz(
  argv: string[],
  io: Pick<ScriptIo, 'stdout' | 'databaseUrl'>,
) {
  const revise = argv.includes('--revise')
  const [course, filename] = z
    .tuple([slugSchema, z.string().min(1)])
    .parse(argv.filter((argument) => argument !== '--revise'))
  const source = await readRepoJson(filename, quizSourceSchema)
  const database = await createDatabase(io.databaseUrl)
  try {
    const lesson = await database.curriculum.findPublishedLessonId(
      course,
      source.module,
      source.lesson,
      new Date(),
    )
    if (!lesson) throw new Error('Published lesson not found.')
    const stored = await database.curriculum.publishQuiz(
      lesson.id,
      source,
      revise,
    )
    if (!isDeepStrictEqual(quizSourceSchema.parse(stored.source), source)) {
      throw new Error(
        'A quiz already exists with different content. No changes were made; use --revise to replace it.',
      )
    }
    io.stdout.write(
      `Published quiz: ${course}/${source.module}/${source.lesson}\n`,
    )
  } finally {
    await database.close()
  }
}

await runCli(import.meta, publishQuiz)
