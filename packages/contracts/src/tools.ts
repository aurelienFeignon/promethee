// Imports only zod: scripts/check-tool-releases.ts loads this file with
// Node's native type stripping, which cannot follow the `.js` specifiers used
// by the other contract modules.
import { z } from 'zod'

/** Stable release number: digits separated by dots, without a leading `v`. */
export const toolVersionSchema = z.string().regex(/^\d+(?:\.\d+)*$/)

/** Where the releases of a tool are published. */
export const toolSourceSchema = z.discriminatedUnion('type', [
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

export const toolSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    name: z.string().trim().min(1).max(80),
    source: toolSourceSchema,
    /** Last version the lessons were walked through with; null until then. */
    validatedVersion: toolVersionSchema.nullable(),
    validatedOn: z.iso.date().nullable(),
    /** Slugs of the courses to walk through again when the tool changes. */
    courses: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)),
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

export const toolsManifestSchema = z
  .object({ tools: z.array(toolSchema).min(1) })
  .strict()
  .refine(
    ({ tools }) => new Set(tools.map(({ id }) => id)).size === tools.length,
    { message: 'tool ids must be unique' },
  )

export type ToolSource = z.infer<typeof toolSourceSchema>
export type Tool = z.infer<typeof toolSchema>
export type ToolsManifest = z.infer<typeof toolsManifestSchema>

// GitHub REST responses read by scripts/check-tool-releases.ts. Only the
// fields the release watch uses are kept.
export const githubReleaseSchema = z.object({
  tag_name: z.string(),
  html_url: z.url(),
  published_at: z.iso.datetime().nullable(),
  draft: z.boolean(),
  prerelease: z.boolean(),
})
export const githubReleasesSchema = z.array(githubReleaseSchema)
export const githubIssuesSchema = z.array(
  z.object({
    number: z.number().int().positive(),
    title: z.string(),
    body: z.string().nullable(),
    user: z.object({ login: z.string() }).nullable(),
    pull_request: z.object({}).optional(),
  }),
)
export const githubIssueSchema = z.object({
  number: z.number().int().positive(),
})

export type GithubRelease = z.infer<typeof githubReleaseSchema>
export type GithubIssue = z.infer<typeof githubIssuesSchema>[number]
