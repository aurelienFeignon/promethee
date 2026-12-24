import { z } from 'zod'
import { inventoryItemSchema, maxInventoryQuantity } from './inventory.js'
import { conflictSchema, optionalText, versionSchema } from './shared.js'

/** Upper bound of the lines of one bill of materials, read in one page. */
export const maxProjectMaterials = 100

/**
 * Status of a line against the current stock: `short` when the stock does
 * not cover the planned quantity, `low` when using it would leave the item
 * at or below its low-stock threshold, `ok` otherwise.
 */
export const materialStatuses = ['ok', 'short', 'low'] as const
export const materialStatusSchema = z.enum(materialStatuses)

/** Longest note of a line of the bill. */
export const maxMaterialNoteLength = 500

const plannedQuantitySchema = z.number().int().min(1).max(maxInventoryQuantity)
const noteSchema = optionalText(maxMaterialNoteLength)

export const projectMaterialInputSchema = z
  .object({
    itemId: z.uuid(),
    quantity: plannedQuantitySchema,
    note: noteSchema,
  })
  .strict()

export const projectMaterialUpdateSchema = z
  .object({
    version: versionSchema,
    quantity: plannedQuantitySchema,
    note: noteSchema,
  })
  .strict()

/** The version the client knows, required to remove a line. */
export const projectMaterialDeleteQuerySchema = z.object({
  version: z.coerce.number().pipe(versionSchema),
})

export const projectMaterialSchema = z.object({
  id: z.uuid(),
  /** The inventory item, with its current stock and version. */
  item: inventoryItemSchema,
  quantity: z.number().int().positive(),
  note: z.string().nullable(),
  version: z.number().int().positive(),
  status: materialStatusSchema,
  /** What the stock lacks to cover the line: above zero only when `short`. */
  shortage: z.number().int().min(0),
})

export const billOfMaterialsSchema = z.object({
  entries: z.array(projectMaterialSchema).max(maxProjectMaterials),
})

/**
 * Consumption of chosen lines: each carries the versions shown, of the line
 * (its planned quantity) and of its item (its stock).
 */
export const consumptionInputSchema = z
  .object({
    materials: z
      .array(
        z
          .object({
            id: z.uuid(),
            version: versionSchema,
            itemVersion: versionSchema,
          })
          .strict(),
      )
      .min(1)
      .max(maxProjectMaterials)
      .refine(
        (lines) => new Set(lines.map(({ id }) => id)).size === lines.length,
      ),
  })
  .strict()

export const materialShortageSchema = z.object({
  materialId: z.uuid(),
  itemId: z.uuid(),
  name: z.string().min(1),
  unit: inventoryItemSchema.shape.unit,
  required: z.number().int().positive(),
  available: z.number().int().min(0),
  shortage: z.number().int().positive(),
})

/** 400 of a consumption refused as a whole: the lines the stock lacks. */
export const consumptionRefusalSchema = z.object({
  error: z.object({
    code: z.literal('INSUFFICIENT_STOCK'),
    params: z.object({ count: z.number().int().positive() }),
  }),
  shortages: z.array(materialShortageSchema).min(1),
})

/** 409 of a line: `current` is its newer state. */
export const projectMaterialConflictSchema = conflictSchema(
  projectMaterialSchema,
)
/** 409 of a consumption: `current` is the whole bill as it stands. */
export const billOfMaterialsConflictSchema = conflictSchema(
  billOfMaterialsSchema,
)

export type MaterialStatus = z.infer<typeof materialStatusSchema>
export type ProjectMaterial = z.infer<typeof projectMaterialSchema>
export type BillOfMaterials = z.infer<typeof billOfMaterialsSchema>
export type MaterialShortage = z.infer<typeof materialShortageSchema>
export type ProjectMaterialInput = z.input<typeof projectMaterialInputSchema>
export type ProjectMaterialUpdate = z.input<typeof projectMaterialUpdateSchema>
export type ConsumptionInput = z.input<typeof consumptionInputSchema>
/** Validated payloads, as the API hands them to the repository. */
export type ProjectMaterialData = z.output<typeof projectMaterialInputSchema>
export type ProjectMaterialUpdateData = z.output<
  typeof projectMaterialUpdateSchema
>
export type ConsumptionData = z.output<typeof consumptionInputSchema>

/**
 * Lines the stock covers, the only ones offered for use; `blocked` leaves
 * out the lines a refused use reported short.
 */
export const coverable = (
  lines: ProjectMaterial[],
  blocked?: ReadonlyMap<string, unknown>,
) => lines.filter(({ id, status }) => status !== 'short' && !blocked?.has(id))
