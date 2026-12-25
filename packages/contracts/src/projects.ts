import { z } from 'zod'
import { versionSchema } from './shared.js'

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

export const taskStatuses = ['TODO', 'IN_PROGRESS', 'DONE'] as const
const taskStatusSchema = z.enum(taskStatuses)
const assigneeSchema = z.object({
  id: z.uuid(),
  displayName: z.string().min(1),
})

export const taskInputSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    assigneeId: z.uuid().nullable(),
  })
  .strict()

export const taskUpdateSchema = z
  .object({
    version: versionSchema,
    status: taskStatusSchema,
    assigneeId: z.uuid().nullable(),
  })
  .strict()

export const taskSchema = taskInputSchema.extend({
  id: z.uuid(),
  status: taskStatusSchema,
  version: z.number().int().positive(),
})

export const boardSchema = z.object({
  tasks: z.array(taskSchema),
  assignees: z.array(assigneeSchema),
})
export type TaskInput = z.input<typeof taskInputSchema>
export type TaskUpdate = z.input<typeof taskUpdateSchema>
export type ProjectTask = z.infer<typeof taskSchema>

/**
 * Notice sent on the event stream after a validated write. It carries only
 * identifiers: clients read the data again through the regular routes.
 */
export const realtimeEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('project.created'),
    projectId: z.uuid(),
    by: z.uuid(),
  }),
  z.object({
    type: z.literal('task.changed'),
    projectId: z.uuid(),
    taskId: z.uuid(),
    version: z.number().int().positive(),
    by: z.uuid(),
  }),
  z.object({
    type: z.literal('project.artifacts.changed'),
    projectId: z.uuid(),
    by: z.uuid(),
  }),
  // An item of the shared inventory was created, edited, adjusted or
  // deleted: the lists and every bill of materials read it again.
  z.object({
    type: z.literal('inventory.changed'),
    itemId: z.uuid(),
    by: z.uuid(),
  }),
  // A line of the bill of materials was added, edited or removed.
  z.object({
    type: z.literal('project.materials.changed'),
    projectId: z.uuid(),
    by: z.uuid(),
  }),
  // Lines of the bill were used: the stocks of the inventory changed too.
  z.object({
    type: z.literal('project.materials.consumed'),
    projectId: z.uuid(),
    by: z.uuid(),
  }),
  // A turn of the assistant ended: its author reads the conversation
  // again. Never any text of the conversation (ADR 0002 amended).
  z.object({
    type: z.literal('agent.message.completed'),
    conversationId: z.uuid(),
    messageId: z.uuid(),
    by: z.uuid(),
  }),
])
export type RealtimeEvent = z.infer<typeof realtimeEventSchema>
