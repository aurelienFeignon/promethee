import { z } from 'zod'
import {
  conflictSchema,
  optionalText,
  pageQuerySchema,
  paged,
  versionSchema,
} from './shared.js'

export const inventoryCategories = [
  'FILAMENT',
  'ELECTRONICS',
  'HARDWARE',
  'TOOL',
  'CONSUMABLE',
  'OTHER',
] as const
export const inventoryUnits = ['PIECE', 'GRAM', 'METER'] as const
export const adjustmentReasons = [
  'PURCHASE',
  'USE',
  'CORRECTION',
  'LOSS',
] as const

/** Upper bound of a stock and of one adjustment: a million units. */
export const maxInventoryQuantity = 1_000_000
export const inventoryPageSize = 50
/** Longest name of an item. */
export const maxItemNameLength = 100
/** Longest search of the inventory list, as long as an item name. */
export const maxInventorySearch = maxItemNameLength
/** Longest location of an item. */
export const maxItemLocationLength = 100
/** Longest note of an item. */
export const maxItemNoteLength = 1000
/** Longest note of an adjustment. */
export const maxAdjustmentNoteLength = 500
export const adjustmentPageSize = 20

export const inventoryCategorySchema = z.enum(inventoryCategories)
export const inventoryUnitSchema = z.enum(inventoryUnits)
export const adjustmentReasonSchema = z.enum(adjustmentReasons)

const quantitySchema = z.number().int().min(0).max(maxInventoryQuantity)

const metadataShape = {
  name: z.string().trim().min(1).max(maxItemNameLength),
  category: inventoryCategorySchema,
  lowStockThreshold: quantitySchema.nullable(),
  location: optionalText(maxItemLocationLength),
  note: optionalText(maxItemNoteLength),
}

/**
 * Creation: the initial quantity is recorded as a first correction. The
 * unit is fixed from then on, as it gives its meaning to the stock and to
 * every adjustment of the journal.
 */
export const inventoryItemInputSchema = z
  .object({
    ...metadataShape,
    unit: inventoryUnitSchema,
    quantity: quantitySchema,
  })
  .strict()

/** Metadata only: the quantity changes through an adjustment, the unit never. */
export const inventoryItemUpdateSchema = z
  .object({ ...metadataShape, version: versionSchema })
  .strict()

/** The version the client knows, required to delete an item. */
export const inventoryDeleteQuerySchema = z.object({
  version: z.coerce.number().pipe(versionSchema),
})

/** Filters of the list; the API trims the search, whatever the client sent. */
export const inventoryListQuerySchema = z.object({
  page: pageQuerySchema,
  category: inventoryCategorySchema.optional(),
  lowStock: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  search: z.string().trim().max(maxInventorySearch).optional(),
})

export const inventoryAdjustmentInputSchema = z
  .object({
    version: versionSchema,
    delta: z
      .number()
      .int()
      .min(-maxInventoryQuantity)
      .max(maxInventoryQuantity)
      .refine((value) => value !== 0),
    reason: adjustmentReasonSchema,
    note: optionalText(maxAdjustmentNoteLength),
  })
  .strict()

export const inventoryItemSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  category: inventoryCategorySchema,
  unit: inventoryUnitSchema,
  quantity: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0).nullable(),
  /** Derived: the quantity is at or below the threshold. */
  lowStock: z.boolean(),
  location: z.string().nullable(),
  note: z.string().nullable(),
  version: z.number().int().positive(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export const inventoryItemsSchema = paged(inventoryItemSchema)

export const inventoryAdjustmentSchema = z.object({
  id: z.uuid(),
  delta: z.number().int(),
  quantityAfter: z.number().int().min(0),
  reason: adjustmentReasonSchema,
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
  /** Null once the author's profile has been deleted. */
  author: z.string().nullable(),
})

export const inventoryAdjustmentsSchema = paged(inventoryAdjustmentSchema)

export const inventoryAdjustmentResultSchema = z.object({
  item: inventoryItemSchema,
  adjustment: inventoryAdjustmentSchema,
})

/** 409: the item changed since the version sent; `current` is its state. */
export const inventoryConflictSchema = conflictSchema(inventoryItemSchema)

export type InventoryCategory = z.infer<typeof inventoryCategorySchema>
export type InventoryUnit = z.infer<typeof inventoryUnitSchema>
export type AdjustmentReason = z.infer<typeof adjustmentReasonSchema>
export type InventoryItemInput = z.input<typeof inventoryItemInputSchema>
export type InventoryItemUpdate = z.input<typeof inventoryItemUpdateSchema>
export type InventoryAdjustmentInput = z.input<
  typeof inventoryAdjustmentInputSchema
>
/** Validated payloads, as the API hands them to the repository. */
export type InventoryItemData = z.output<typeof inventoryItemInputSchema>
export type InventoryItemUpdateData = z.output<typeof inventoryItemUpdateSchema>
export type InventoryAdjustmentData = z.output<
  typeof inventoryAdjustmentInputSchema
>
export type InventoryItem = z.infer<typeof inventoryItemSchema>
export type InventoryAdjustment = z.infer<typeof inventoryAdjustmentSchema>
export type InventoryFilters = Partial<
  Omit<z.output<typeof inventoryListQuerySchema>, 'page'>
>

/** Translation of a quantity: `inventory:quantity<UNIT>` with a count. */
type QuantityText = (key: string, values: { count: number }) => string

/**
 * Quantity in its unit, from the `inventory` catalogue: « 12 pièces »,
 * « 750 g ». A signed change keeps its sign (« −50 g »).
 */
export function formatQuantity(
  t: QuantityText,
  unit: InventoryUnit,
  value: number,
  signed = false,
) {
  const text = t(`inventory:quantity${unit}`, { count: Math.abs(value) })
  if (!signed) return text
  return `${value < 0 ? '−' : '+'}${text}`
}
