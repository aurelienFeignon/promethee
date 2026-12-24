import { z } from 'zod'
import { slugSchema } from './curriculum.js'

/** Stable release number: digits separated by dots, without a leading `v`. */
export const toolVersionSchema = z.string().regex(/^\d+(?:\.\d+)*$/)

/** Where the releases of a tool are published. */
const toolSourceSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('github'),
      repository: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
    })
    .strict(),
  // Official page of a tool that does not publish on GitHub: followed by hand.
  z
    .object({
      type: z.literal('url'),
      url: z.url({ protocol: /^https$/ }),
    })
    .strict(),
])

const toolSchema = z
  .object({
    id: slugSchema,
    name: z.string().trim().min(1).max(80),
    source: toolSourceSchema,
    /** Last version the lessons were walked through with; null until then. */
    validatedVersion: toolVersionSchema.nullable(),
    validatedOn: z.iso.date().nullable(),
    /** Slugs of the courses to walk through again when the tool changes. */
    courses: z.array(slugSchema),
    note: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
  .refine(
    ({ validatedVersion, validatedOn }) =>
      (validatedVersion === null) === (validatedOn === null),
    { message: 'validatedVersion and validatedOn go together' },
  )
  .refine(({ courses }) => new Set(courses).size === courses.length, {
    message: 'courses must be unique',
  })

/** Manifest of the taught tools, content/tools.json. */
export const toolsManifestSchema = z
  .object({ tools: z.array(toolSchema).min(1) })
  .strict()
  .refine(
    ({ tools }) => new Set(tools.map(({ id }) => id)).size === tools.length,
    { message: 'tool ids must be unique' },
  )

export type Tool = z.infer<typeof toolSchema>
