import { z } from 'zod'

export const projectInputSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(2000),
  })
  .strict()

export const projectSchema = projectInputSchema.extend({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  createdBy: z.string().min(1),
})

export const projectsSchema = z.object({
  entries: z.array(projectSchema),
  hasMore: z.boolean(),
})

export type ProjectInput = z.input<typeof projectInputSchema>
export type Project = z.infer<typeof projectSchema>
