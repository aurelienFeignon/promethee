import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { courseSourceSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { environment } from '../config.js'

const [filename, ...rest] = process.argv.slice(2)
if (!filename || rest.length)
  throw new Error('Usage: pnpm content:publish path/to/course.json')

const source = courseSourceSchema.parse(
  JSON.parse(
    await readFile(
      resolve(import.meta.dirname, '../../../..', filename),
      'utf8',
    ),
  ),
)
const sourceDigest = createHash('sha256')
  .update(JSON.stringify(source))
  .digest('hex')
const database = await createDatabase(environment.DATABASE_URL)
try {
  const published = await database.curriculum.publish(source, sourceDigest)
  if (published.sourceDigest !== sourceDigest) {
    throw new Error(
      `Course "${source.slug}" already exists with different content. No changes were made.`,
    )
  }
  process.stdout.write(`Published: ${source.slug}\n`)
} finally {
  await database.close()
}
