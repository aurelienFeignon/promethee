import { z } from 'zod'

/** Version sent back by a client to protect a write against concurrent ones. */
export const versionSchema = z.number().int().positive().max(2147483646)

/** Optional text: blank is stored as null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => value || null)

/** Page number of a paginated list, first page by default. */
export const pageQuerySchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(100000)
  .default(1)

/** One page of a list: the entries and whether another page follows. */
export const paged = <T extends z.ZodType>(entry: T) =>
  z.object({ entries: z.array(entry), hasMore: z.boolean() })

/** 409 body of a versioned write: `current` is the newer state. */
export const conflictSchema = <T extends z.ZodType>(current: T) =>
  z.object({ error: z.object({ code: z.literal('CONFLICT') }), current })

/** A whole number typed in a field, from `min` to `max`; null otherwise. */
export function parseWholeNumber(text: string, min: number, max: number) {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= min && value <= max ? value : null
}
