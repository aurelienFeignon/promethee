import { courseSourceSchema } from '@promethee/contracts'
import { courseDigest } from '@promethee/database'
import type { CurriculumRepository } from '@promethee/database'
import { readRepoJson } from './cli.js'
import { readCourseFigures } from './course-figures.js'

/** A course file of the repository with its checked figures and digest. */
export async function readRepoCourse(filename: string) {
  const source = await readRepoJson(filename, courseSourceSchema)
  const figures = await readCourseFigures(filename, source)
  return { source, figures, sourceDigest: courseDigest(source, figures) }
}

/**
 * Publishes a course of the repository as its file gives it: the script
 * `content:publish`, the bench and the tests of the slip (T8). The course
 * kept is the one already published when it differs.
 */
export async function publishRepoCourse(
  curriculum: Pick<CurriculumRepository, 'publish'>,
  filename: string,
) {
  const { source, figures, sourceDigest } = await readRepoCourse(filename)
  const published = await curriculum.publish(source, sourceDigest, figures)
  return { source, sourceDigest, published }
}
