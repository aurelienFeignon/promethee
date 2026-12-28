import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { courseFigureFiles } from '@promethee/contracts'
import type { CourseSource } from '@promethee/contracts'
import { svgFigureProblem } from '@promethee/contracts/svg-figure'
import type { CourseFigures } from '@promethee/database'
import { repoPath } from './cli.js'

const utf8 = new TextDecoder('utf-8', { fatal: true })

/**
 * Reads and checks the SVG of every figure a course names, from the folder
 * of its file (`figures/…`). Throws on the first figure missing, not UTF-8
 * or refused by `svgFigureProblem`, before anything is written.
 */
export async function readCourseFigures(
  filename: string,
  source: CourseSource,
): Promise<CourseFigures> {
  const folder = dirname(repoPath(filename))
  const figures: Record<string, string> = {}
  for (const file of courseFigureFiles(source)) {
    const bytes = await readFile(resolve(folder, file))
    let svg: string
    try {
      svg = utf8.decode(bytes)
    } catch {
      throw new Error(`Figure "${file}" is not UTF-8 text.`)
    }
    const problem = svgFigureProblem(svg)
    if (problem) throw new Error(`Figure "${file}" is refused: ${problem}.`)
    figures[file] = svg
  }
  return figures
}
