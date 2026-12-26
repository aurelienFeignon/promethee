import { circuitLessons, circuitMinAge } from '@promethee/contracts'
import type {
  CircuitCheck,
  CircuitLessonNeed,
  CircuitNetlist,
  InventoryUnit,
} from '@promethee/contracts'
import type { InventoryRepository } from '@promethee/database'
import type { Actor } from '../access/access.js'
import { ageAt } from '../auth/age.js'
import { missingLessons } from '../print/lesson.js'
import type { MissingLessons, SlicingLessonSource } from '../print/lesson.js'
import { checkCircuit } from './check.js'
import type { StockItem } from './check.js'

/** What the check of a diagram reads: the stock and the lessons done. */
export interface CircuitSources {
  inventory: Pick<InventoryRepository, 'get'>
  curriculum: SlicingLessonSource
}

/** A child of unknown age, or younger than the course of the lesson. */
export const tooYoungForCircuits = (actor: Actor, now = new Date()) => {
  if (actor.role !== 'CHILD') return false
  const age = actor.birth && ageAt(actor.birth, now)
  return age === null || age < circuitMinAge
}

/** Why the check does not run for a child; nothing for an adult. */
export type CircuitGate =
  | { code: 'TOO_YOUNG'; minAge: number }
  | ({ code: 'LESSON_REQUIRED' } & MissingLessons<CircuitLessonNeed>)

/**
 * The check of a diagram for `actor` (ADR 0006, T9): the page « Vérifier
 * mon schéma » and the assistant's `circuit_check` both run it here. A
 * child gets it from the age of the electronics course, once the lesson
 * « Orienter une LED en simulation » is done; the age is read first, as
 * the lesson does not change it. Then the pure check, against the items
 * of the inventory the parts name.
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
  const stock = new Map<string, StockItem>()
  for (const id of ids) {
    const item = await sources.inventory.get(id)
    if (item)
      stock.set(id, {
        name: item.name,
        unit: item.unit as InventoryUnit,
        quantity: item.quantity,
        lowStockThreshold: item.lowStockThreshold,
      })
  }
  return { check: checkCircuit(netlist, stock) }
}
