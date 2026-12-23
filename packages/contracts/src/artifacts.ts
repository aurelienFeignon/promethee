import { z } from 'zod'

export const maxArtifactBytes = 5 * 1024 * 1024
export const maxArtifactPageSize = 100
export const maxProjectArtifacts = 50
export const artifactFilenameSchema = z
  .string()
  .trim()
  .min(5)
  .max(120)
  .refine(
    (name) =>
      !name.startsWith('.') &&
      !name.includes('/') &&
      !name.includes('\\') &&
      [...name].every(
        (letter) =>
          letter.codePointAt(0)! >= 32 && letter.codePointAt(0) !== 127,
      ) &&
      name.toLowerCase().endsWith('.stl'),
  )

export const artifactSchema = z.object({
  id: z.uuid(),
  filename: artifactFilenameSchema,
  size: z.number().int().positive().max(maxArtifactBytes),
  triangles: z.number().int().positive(),
  createdAt: z.iso.datetime(),
  uploadedBy: z.string().min(1),
})
export const artifactsSchema = z.object({
  entries: z.array(artifactSchema),
  hasMore: z.boolean(),
})

export const attachedArtifactSchema = artifactSchema.extend({
  attachedAt: z.iso.datetime(),
})
export const projectArtifactSchema = attachedArtifactSchema.extend({
  attachedBy: z.string().min(1),
})
export const projectArtifactsSchema = z.object({
  entries: z.array(projectArtifactSchema).max(maxProjectArtifacts),
})
export type ProjectArtifact = z.infer<typeof projectArtifactSchema>

export const realizationInputSchema = z
  .object({ artifactId: z.uuid() })
  .strict()
export const realizationSchema = z.object({
  realization: attachedArtifactSchema.nullable(),
})
export type RealizationInput = z.input<typeof realizationInputSchema>
