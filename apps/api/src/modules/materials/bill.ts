import type {
  BillOfMaterials,
  MaterialStatus,
  ProjectMaterial,
} from '@promethee/contracts'
import type { MaterialsRepository } from '@promethee/database'
import { serializeItem } from '../inventory/serialize.js'

type LineRecord = NonNullable<
  Awaited<ReturnType<MaterialsRepository['list']>>
>[number]

/** The status of a line against the current stock of its item. */
export function materialStatus(
  stock: number,
  threshold: number | null,
  planned: number,
): { status: MaterialStatus; shortage: number } {
  if (stock < planned) return { status: 'short', shortage: planned - stock }
  if (threshold !== null && stock - planned <= threshold)
    return { status: 'low', shortage: 0 }
  return { status: 'ok', shortage: 0 }
}

export function serializeLine({ item, ...line }: LineRecord): ProjectMaterial {
  return {
    ...line,
    item: serializeItem(item),
    ...materialStatus(item.quantity, item.lowStockThreshold, line.quantity),
  }
}

export const serializeBill = (lines: LineRecord[]): BillOfMaterials => ({
  entries: lines.map(serializeLine),
})

/**
 * The bill of materials of a project read against the current stock, null
 * when the project does not exist. The route `GET /projects/:id/materials`
 * and the assistant's `project_missing` both read it here.
 */
export async function readBill(
  repository: Pick<MaterialsRepository, 'list'>,
  projectId: string,
): Promise<BillOfMaterials | null> {
  const lines = await repository.list(projectId)
  return lines && serializeBill(lines)
}
