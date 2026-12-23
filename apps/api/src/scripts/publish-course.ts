import { courseSourceSchema } from '@promethee/contracts'
import { courseDigest, createDatabase } from '@promethee/database'
import { readRepoJson, runCli, type ScriptIo } from './cli.js'

/** Publishes, extends or revises a course; throws when nothing may change. */
export async function publishCourse(
  argv: string[],
  io: Pick<ScriptIo, 'stdout' | 'databaseUrl'>,
) {
  const [filename, ...rest] = argv
  const extend = rest.length === 1 && rest[0] === '--extend'
  const previousFilename =
    rest.length === 2 && rest[0] === '--revise-from' ? rest[1] : undefined
  if (!filename || (rest.length && !extend && !previousFilename))
    throw new Error(
      'Usage: pnpm content:publish path/to/course.json [--extend | --revise-from previous.json]',
    )

  const source = await readRepoJson(filename, courseSourceSchema)
  const previous = previousFilename
    ? await readRepoJson(previousFilename, courseSourceSchema)
    : undefined
  const database = await createDatabase(io.databaseUrl)
  try {
    if (previous || extend) {
      const result = previous
        ? await database.curriculum.reviseLessons(source, previous)
        : await database.curriculum.extend(source)
      if (result === 'missing')
        throw new Error(
          `Course "${source.slug}" does not exist. Publish it first.`,
        )
      if (result === 'conflict')
        throw new Error(
          previous
            ? `Course "${source.slug}" revision conflicts with the current version or changes lesson structure. No changes were made.`
            : `Course "${source.slug}" extension changes existing content or order. No changes were made.`,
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
    io.stdout.write(`Published: ${source.slug}\n`)
  } finally {
    await database.close()
  }
}

await runCli(import.meta, publishCourse)
