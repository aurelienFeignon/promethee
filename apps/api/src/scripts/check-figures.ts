import { courseFigureFiles } from '@promethee/contracts'
import { runCli, type ScriptIo } from './cli.js'
import { readRepoCourse } from './repo-course.js'

/**
 * Checks a course file and its figures as the publication would, without
 * a database: the illustrator runs it before asking for a publication.
 */
export async function checkFigures(
  argv: string[],
  io: Pick<ScriptIo, 'stdout'>,
) {
  const [filename, ...rest] = argv
  if (!filename || rest.length)
    throw new Error('Usage: pnpm content:check-figures path/to/course.json')
  const { source } = await readRepoCourse(filename)
  for (const file of courseFigureFiles(source))
    io.stdout.write(`Checked: ${file}\n`)
  io.stdout.write(`Figures ready: ${source.slug}\n`)
}

await runCli(import.meta, checkFigures)
