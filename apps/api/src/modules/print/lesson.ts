import { printSlipLessons } from '@promethee/contracts'
import type { Actor } from '../access/access.js'
import { missingLessons } from '../curriculum/lesson-gate.js'
import type { LessonSource } from '../curriculum/lesson-gate.js'

/**
 * The lessons of the print slip `actor` must do first (ADR 0006, D6):
 * the rules of the workshop, starting a print and the slicing lesson.
 */
export const missingPrintLessons = (
  curriculum: LessonSource,
  actor: Actor,
  now = new Date(),
) => missingLessons(curriculum, actor, printSlipLessons, now)
