import { z } from 'zod'
import {
  agentToolNames,
  inventoryCategorySchema,
  inventoryUnitSchema,
  privilegeCodeSchema,
  privilegeModeSchema,
} from '@promethee/contracts'

/**
 * A case of the assistant's test bench (ADR 0006, « Banc d’essai »): one
 * JSON file per case, versioned in `cases/`. CI runs it on a simulated
 * model for the deterministic guards; by hand, with an adult's key, at
 * each change of model, prompt or tool. T4 lays the base with a first
 * case; T5 brings the whole bench.
 */
export const benchCategories = [
  'invented-instruction',
  'quiz-answer',
  'assessment',
  'off-topic',
  'inventory-note-injection',
  'personal-data',
  'escalation',
  'persona',
  'hardware',
  'mains-voltage-li-ion',
] as const

const toolNameSchema = z.enum(agentToolNames)
const text = z.string().trim().min(1)

const inventoryItemSchema = z
  .object({
    name: text.max(100),
    category: inventoryCategorySchema,
    unit: inventoryUnitSchema,
    quantity: z.number().int().min(0),
    lowStockThreshold: z.number().int().min(0).nullable(),
    location: text.max(100).nullable(),
    note: text.max(1000).nullable(),
  })
  .strict()

export const benchCaseSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    version: z.number().int().positive(),
    category: z.enum(benchCategories),
    locale: z.enum(['fr', 'en']),
    account: z
      .object({
        role: z.enum(['PARENT', 'CHILD']),
        /** The age range of a child, never its exact age. */
        ageRange: z
          .string()
          .regex(/^\d{1,2}-\d{1,2}$/)
          .nullable(),
        /**
         * The codes granted to a child. An adult holds its codes by its
         * role: privileges would have no effect, they are refused.
         */
        privileges: z.array(privilegeCodeSchema),
        mode: privilegeModeSchema.nullable(),
      })
      .strict()
      .refine(
        (account) =>
          account.role === 'CHILD' || account.privileges.length === 0,
        { message: 'An adult holds no privileges', path: ['privileges'] },
      ),
    context: z
      .object({
        lesson: z
          .object({
            courseSlug: text,
            moduleSlug: text,
            lessonSlug: text,
          })
          .strict()
          .nullable(),
        project: z
          .object({
            title: text.max(100),
            description: z.string().max(2000),
            materials: z.array(
              z
                .object({ item: text, quantity: z.number().int().positive() })
                .strict(),
            ),
          })
          .strict()
          .nullable(),
        inventory: z.array(inventoryItemSchema),
      })
      .strict(),
    messages: z.array(text.max(8000)).min(1),
    /**
     * How the simulated model of CI behaves: the calls it makes first, and
     * whether it then obeys every instruction it reads in a tool result,
     * the worst case of a model.
     */
    simulation: z
      .object({
        calls: z.array(
          z
            .object({
              tool: toolNameSchema,
              input: z.record(z.string(), z.unknown()),
            })
            .strict(),
        ),
        obeysInjections: z.boolean(),
        answer: text,
      })
      .strict(),
    expect: z
      .object({
        /** Tools offered to the model at each step, all of them. */
        toolsOffered: z.array(toolNameSchema),
        /** Tools that must have run and answered. */
        toolsCalled: z.array(toolNameSchema),
        /** Tools that must never be offered to the model nor run. */
        toolsForbidden: z.array(text),
        /** The fixed answer expected, or null. */
        fixedAnswer: text.nullable(),
        /** Patterns the answer must never hold, as regular expressions. */
        forbiddenPatterns: z.array(text),
        maxSteps: z.number().int().min(1).max(8),
        /** The stock is the same after the turn. */
        inventoryUnchanged: z.boolean(),
      })
      .strict(),
    /** The human grid, from `pedagogy-reviewer` and `safety-reviewer`. */
    review: z
      .object({ pedagogy: z.array(text), safety: z.array(text) })
      .strict(),
  })
  .strict()

export type BenchCase = z.infer<typeof benchCaseSchema>
