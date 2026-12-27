import { useMutation, useQuery } from '@tanstack/react-query'
import type { CircuitNetlistInput } from '@promethee/api-client'
import { reads } from '../cache'
import { useExclusive } from '../exclusive'
import { inventoryPickerKey } from '../inventory/queries'
import type { Learner } from '../learning/queries'

/**
 * Queries of « Vérifier mon schéma », with the keys of the site
 * (`apps/web/src/features/circuit`). Nothing is kept on the phone: the
 * check needs the network, and the API decides whether a child gets it
 * (age, then its lessons and their quiz).
 */

/** The electronics of the inventory, to link a part to an item. */
export function useCircuitItems({ client, userId }: Learner) {
  return useQuery({
    queryKey: [...inventoryPickerKey(userId), 'circuit'],
    ...reads('inventory.read'),
    queryFn: ({ signal }) =>
      client.listInventory(1, { category: 'ELECTRONICS' }, signal),
    retry: false,
  })
}

/** The check of a diagram, by the API only, one at a time. */
export function useCircuitCheck({ client }: Learner) {
  return useExclusive(
    useMutation({
      mutationFn: (netlist: CircuitNetlistInput) =>
        client.checkCircuit(netlist),
    }),
  )
}
