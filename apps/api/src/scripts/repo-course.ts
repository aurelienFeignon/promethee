import { courseSourceSchema } from '@promethee/contracts'
import { courseDigest } from '@promethee/database'
import type { CurriculumRepository } from '@promethee/database'
import { readRepoJson } from './cli.js'

/**
 * Publishes a course of the repository as its file gives it: the script
 * `content:publish`, the bench and the tests of the slip (T8). The course
 * kept is the one already published when it differs.
 */
export async function publishRepoCourse(
  curriculum: Pick<CurriculumRepository, 'publish'>,
  filename: string,
) {
  const source = await readRepoJson(filename, courseSourceSchema)
  const sourceDigest = courseDigest(source)
  const published = await curriculum.publish(source, sourceDigest)
  return { source, sourceDigest, published }
}
