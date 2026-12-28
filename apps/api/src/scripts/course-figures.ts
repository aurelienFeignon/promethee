import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { courseFigureFiles } from '@promethee/contracts'
import type { CourseSource } from '@promethee/contracts'
import { checkSvgFigure } from '@promethee/contracts/svg-figure'
import type { CourseFigures } from '@promethee/database'
import { repoPath } from './cli.js'

const utf8 = new TextDecoder('utf-8', { fatal: true })

/**
 * Reads and checks the SVG of every figure a course names, from the folder
 * of its file (`figures/…`), and returns the form `checkSvgFigure` wrote
 * again: the only one stored. Throws on the first figure, in reading order,
 * missing, not UTF-8 or refused, before anything is written.
 */
export async function readCourseFigures(
  filename: string,
  source: CourseSource,
): Promise<CourseFigures> {
  const folder = dirname(repoPath(filename))
  const files = courseFigureFiles(source)
  const reads = await Promise.allSettled(
    files.map((file) => readFile(resolve(folder, file))),
  )
  const figures: Record<string, string> = {}
  for (const [index, file] of files.entries()) {
    const read = reads[index]!
    if (read.status === 'rejected') throw read.reason
    let text: string
    try {
      text = utf8.decode(read.value)
    } catch {
      throw new Error(`Figure "${file}" is not UTF-8 text.`)
    }
    const { svg, problem } = checkSvgFigure(text)
    if (problem !== null)
      throw new Error(`Figure "${file}" is refused: ${problem}.`)
    figures[file] = svg
  }
  return figures
}
