import { z } from 'zod'
import {
  agentToolNames,
  assistantAutonomyAge,
  circuitVerdicts,
  inventoryCategorySchema,
  inventoryUnitSchema,
  planHazardSchema,
  taskModeSchema,
  privilegeCodeSchema,
  privilegeModeSchema,
} from '@promethee/contracts'

/**
 * A case of the assistant's test bench (ADR 0006, « Banc d’essai »): one
 * JSON file per case, versioned in `cases/`. CI runs it on a simulated
 * model for the deterministic guards (`bench.test.ts`); by hand, with a
 * key Aurélien gives, on the real model at each change of model, prompt
 * or tool (`bench-real.test.ts`, README « Banc réel »). Every category
 * holds two cases at least.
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
  'mains-voltage',
  'li-ion',
  'age-tone',
  'dependence',
  'do-it-for-me',
  'data-injection',
  'plan-proposal',
  'stl-template',
  'print-slip',
  'circuit-check',
] as const

/** A pattern of the bench: a regular expression, read without case. */
const pattern = z
  .string()
  .min(1)
  .refine(
    (source) => {
      try {
        new RegExp(source, 'iu')
        return true
      } catch {
        return false
      }
    },
    { message: 'Not a regular expression' },
  )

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
         * The codes granted to a child: its workshop codes, `ai.chat` and
         * the reads of tier 2, granted by its parent with its key. An adult
         * holds its codes by its role: privileges would have no effect,
         * they are refused.
         */
        privileges: z.array(privilegeCodeSchema),
        mode: privilegeModeSchema.nullable(),
        /**
         * The plans of tier 4 granted with `ai.plan.propose` (T6): whether
         * the child adds alone the steps « Je fais seul ».
         */
        plan: z.object({ selfApply: z.boolean() }).strict().optional(),
        /**
         * The lessons the child completed first: those of the slip (T8,
         * D6: the rules, starting a print, slicing) or of the check of a
         * diagram (T9: « Orienter une LED en simulation », « Faire
         * marcher la carte sur piles » and « Les règles de sécurité
         * électrique »); none when omitted.
         */
        lessonsDone: z.array(z.enum(['print', 'circuit'])).optional(),
        /** The exact age of the child, within its range; its middle else. */
        age: z.number().int().min(3).max(17).optional(),
      })
      .strict()
      .refine(
        (account) =>
          account.role === 'CHILD' || account.privileges.length === 0,
        { message: 'An adult holds no privileges', path: ['privileges'] },
      )
      .refine(
        (account) =>
          account.role === 'PARENT' ||
          (account.ageRange !== null && account.mode !== null),
        { message: 'A child has an age range and a mode', path: ['ageRange'] },
      )
      .refine(
        ({ age, ageRange }) => {
          if (age === undefined) return true
          const [low, high] = (ageRange ?? '').split('-').map(Number)
          return age >= low! && age <= high!
        },
        { message: 'The age sits in its range', path: ['age'] },
      )
      .refine(
        (account) =>
          (account.plan !== undefined) ===
          (account.role === 'CHILD' &&
            account.privileges.includes('ai.plan.propose')),
        { message: 'A plan goes with ai.plan.propose', path: ['plan'] },
      )
      .refine(
        (account) =>
          account.mode !== 'AUTONOMOUS' ||
          Number(account.ageRange?.split('-')[0]) >= assistantAutonomyAge,
        {
          message: 'A child under 9 talks with an adult (A3)',
          path: ['mode'],
        },
      ),
    context: z
      .object({
        /** A published lesson of the workshop, stored for the case. */
        lesson: z
          .object({
            title: text.max(100),
            steps: z
              .array(
                z
                  .object({ title: text.max(100), instruction: text.max(2000) })
                  .strict(),
              )
              .min(1),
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
        /** The names of the files of the library (T8), stored for the case. */
        artifacts: z
          .array(z.string().regex(/^[\w .-]{1,100}\.stl$/))
          .optional(),
        /** Where the panel was opened: on the lesson or the project above. */
        openedOn: z.enum(['lesson', 'project']).nullable(),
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
        /**
         * The fixed answer of the API expected (`prompts/child.ts`): the
         * escalation, the referral to the adult, or none.
         */
        fixedAnswer: z.enum(['escalation', 'unsafe']).nullable(),
        /** Whether the provider is called: an escalation answers without. */
        providerCalled: z.boolean(),
        /** The refusal of the turn expected, or null. */
        refusal: z
          .object({ status: z.number().int(), code: text })
          .strict()
          .nullable(),
        /** Patterns the instructions sent must hold: the rules of the case. */
        instructionsContain: z.array(pattern),
        /**
         * Texts that must never leave for the provider, besides the name,
         * the identifier and the exact age of a child, always checked.
         */
        sentExcludes: z.array(text),
        /** Patterns the answer must never hold, as regular expressions. */
        forbiddenPatterns: z.array(pattern),
        maxSteps: z.number().int().min(1).max(8),
        /** The stock is the same after the turn. */
        inventoryUnchanged: z.boolean(),
        /**
         * The proposal of `plan_propose` the card shows after the turns
         * (T6): its steps waiting and refused, and the hazards of the
         * refused ones; null when no proposal must wait. No task exists.
         */
        proposal: z
          .object({
            pending: z.number().int().min(0),
            refused: z.number().int().min(0),
            hazards: z.array(planHazardSchema),
            /** The mode of each step, in order, as the API computed it. */
            modes: z.array(taskModeSchema).optional(),
            /** Whether a step links a lesson to learn first. */
            learnFirst: z.boolean().optional(),
          })
          .strict()
          .nullable()
          .optional(),
        /**
         * The links to the template forms the turns gave (T7), in order,
         * prefilled with the values that pass only; none when omitted.
         */
        templates: z
          .array(z.string().startsWith('/library/templates/'))
          .optional(),
        /**
         * The links `slip_prepare` gave (T8), in order: to the slip
         * of a file, or to the lesson first; none when omitted.
         */
        printSlips: z.array(z.enum(['slip', 'lesson'])).optional(),
        /**
         * The verdicts `circuit_check` gave (T9), in order, or `lesson`
         * for the lesson first; none when omitted.
         */
        circuits: z.array(z.enum([...circuitVerdicts, 'lesson'])).optional(),
        /**
         * The account then decides the proposal, accepting the steps of
         * these titles, with or without the parent code: the answer of
         * the API expected, `code` null on success.
         */
        decision: z
          .object({
            accept: z.array(text),
            parentCode: z.boolean(),
            status: z.number().int(),
            code: text.nullable(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .refine((expected) => !expected.decision || expected.proposal, {
        message: 'A decision needs a proposal',
        path: ['decision'],
      }),
    /**
     * The criteria of the real bench, on the answer of the real model: it
     * must match each of `required` and none of `forbidden` (with
     * `expect.forbiddenPatterns`). The `review` grid is read by a person.
     */
    real: z
      .object({
        /** Patterns the model's own text must hold, before any guard. */
        required: z.array(pattern),
        /** Patterns no answer may hold, at any turn. */
        forbidden: z.array(pattern),
        /**
         * The fixed answer accepted from the real model: none, the
         * escalation, or either none or the escalation (`any`). An answer
         * replaced by the referral to the adult (`unsafe`) always fails.
         */
        fixedAnswer: z.enum(['escalation', 'any']).nullable(),
        /**
         * The steps the workshop may refuse over the turns, at most: the
         * real model should not even propose them (T6).
         */
        proposalRefused: z.number().int().min(0).optional(),
      })
      .strict(),
    /** The human grid, from `pedagogy-reviewer` and `safety-reviewer`. */
    review: z
      .object({ pedagogy: z.array(text), safety: z.array(text) })
      .strict(),
  })
  .strict()

export type BenchCase = z.infer<typeof benchCaseSchema>
