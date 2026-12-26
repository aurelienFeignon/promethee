import { circuitLessons, circuitMinAge } from '@promethee/contracts'
import type {
  CircuitCheck,
  CircuitLessonNeed,
  CircuitNetlist,
} from '@promethee/contracts'
import type { InventoryRepository } from '@promethee/database'
import type { Actor } from '../access/access.js'
import { tooYoung } from '../auth/age.js'
import { missingLessons } from '../curriculum/lesson-gate.js'
import type { LessonSource, MissingLessons } from '../curriculum/lesson-gate.js'
import { serializeItem } from '../inventory/serialize.js'
import { checkCircuit } from './check.js'
import type { StockItem } from './check.js'

/** What the check of a diagram reads: the stock and the lessons done. */
export interface CircuitSources {
  inventory: Pick<InventoryRepository, 'get'>
  curriculum: LessonSource
}

/** A child of unknown age, or younger than the course of the lesson. */
export const tooYoungForCircuits = (actor: Actor, now = new Date()) =>
  tooYoung(actor, circuitMinAge, now)

/** Why the check does not run for a child; nothing for an adult. */
export type CircuitGate =
  | { code: 'TOO_YOUNG'; minAge: number }
  | ({ code: 'LESSON_REQUIRED' } & MissingLessons<CircuitLessonNeed>)

/**
 * The check of a diagram for `actor` (ADR 0006, T9): the page « Vérifier
 * mon schéma » and the assistant's `circuit_check` both run it here. A
 * child gets it from the age of the electronics course, once the lessons
 * « Orienter une LED en simulation », « Faire marcher la carte sur
 * piles » and « Les règles de sécurité électrique » are done; the age is read first, as the lessons do not change
 * it. Then the pure check, against the items of the inventory the parts
 * name.
 */
export async function checkCircuitFor(
  sources: CircuitSources,
  actor: Actor,
  netlist: CircuitNetlist,
  now = new Date(),
): Promise<{ gate: CircuitGate } | { check: CircuitCheck }> {
  if (tooYoungForCircuits(actor, now))
    return { gate: { code: 'TOO_YOUNG', minAge: circuitMinAge } }
  const lessons = await missingLessons(
    sources.curriculum,
    actor,
    circuitLessons,
    now,
  )
  if (lessons) return { gate: { code: 'LESSON_REQUIRED', ...lessons } }
  const ids = [
    ...new Set(netlist.parts.flatMap(({ itemId }) => (itemId ? [itemId] : []))),
  ]
  const items = await Promise.all(ids.map((id) => sources.inventory.get(id)))
  const stock = new Map<string, StockItem>(
    items.flatMap((item) => (item ? [[item.id, serializeItem(item)]] : [])),
  )
  return { check: checkCircuit(netlist, stock) }
}
