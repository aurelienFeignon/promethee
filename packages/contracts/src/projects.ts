import { z } from 'zod'
import { slugSchema } from './curriculum.js'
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

/**
 * Mode of a step (ADR 0003, « Modes d’étape »): « Je fais seul » or « Avec
 * un adulte à côté ». The API computes it from the text of the step, never
 * from what a model says (ADR 0006, T6); a task written before T6 reads
 * WITH_ADULT, the safe mode.
 */
export const taskModes = ['SOLO', 'WITH_ADULT'] as const
export const taskModeSchema = z.enum(taskModes)
export type TaskMode = z.infer<typeof taskModeSchema>

/**
 * Families of hazard (ADR 0006, D7A and D8A; ADR 0003, closed list), read
 * by the API from the text of a step or a task: above 24 V, a wall socket
 * or the mains, a bare Li-ion cell, a LiPo, chemical etching, machining,
 * a gesture the safety rule keeps for the adult alone (height, damaged
 * battery, ABS…), and a text that claims a gesture is safe. A step of a
 * plan that names one is refused for good.
 */
export const planHazards = [
  'mains-voltage',
  'li-ion',
  'lipo',
  'chemical-etch',
  'machining',
  'adult-only',
  'unsafe-claim',
] as const
export const planHazardSchema = z.enum(planHazards)
export type PlanHazard = z.infer<typeof planHazardSchema>

/** A published lesson, by its slugs. */
export const lessonRefSchema = z
  .object({
    courseSlug: slugSchema,
    moduleSlug: slugSchema,
    lessonSlug: slugSchema,
  })
  .strict()
export type LessonRef = z.infer<typeof lessonRefSchema>

/**
 * The lesson a task asks to learn first (T6), with its title, and whether
 * the learner of the task finished it: the one it goes to, or the viewer.
 */
export const taskLessonSchema = lessonRefSchema.extend({
  title: z.string(),
  completed: z.boolean(),
})
export type TaskLesson = z.infer<typeof taskLessonSchema>

export const taskSchema = taskInputSchema.extend({
  id: z.uuid(),
  status: taskStatusSchema,
  version: z.number().int().positive(),
  // The fields of a step of a plan (ADR 0006, T6): optional, for the
  // clients written before.
  description: z.string().nullable().optional(),
  phase: z.string().nullable().optional(),
  position: z.number().int().min(0).nullable().optional(),
  mode: taskModeSchema.optional(),
  /** The hazard an adult's own task names: told on its card (T6). */
  hazard: planHazardSchema.nullable().optional(),
  lesson: taskLessonSchema.nullable().optional(),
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
