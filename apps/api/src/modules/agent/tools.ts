import { tool } from 'ai'
import type { ToolSet } from 'ai'
import { z } from 'zod'
import {
  agentToolNames,
  circuitCheckPath,
  circuitDisclaimer,
  circuitStopConduct,
  circuitNetlistSchema,
  circuitRefusalText,
  inventoryCategorySchema,
  isAgentToolName,
  maxAgentToolCalls,
  maxInventorySearch,
  planProposeInputSchema,
  printSlipPath,
  slugSchema,
  defaultValues,
  isTextParameter,
  templateIssues,
  templatePath,
  boardPinAmps,
  resistorHotWatts,
  shortCircuitAmps,
} from '@promethee/contracts'
import type {
  AgentCircuitNotice,
  AgentContext,
  AgentMissingLine,
  AgentPrintNotice,
  AgentProposalNotice,
  AgentTemplateNotice,
  AgentToolCall,
  AgentToolEvent,
  AgentToolName,
  AgentToolStatus,
  ApiErrorCode,
  CircuitCheck,
  CircuitIssueCode,
  LessonRef,
  PlanHazard,
  PrivilegeCode,
  TaskMode,
  TemplateIssue,
} from '@promethee/contracts'
import type {
  ArtifactsRepository,
  CurriculumRepository,
  InventoryRepository,
  MaterialsRepository,
  ProjectsRepository,
} from '@promethee/database'
import { can } from '../access/access.js'
import type { AccessContext, Actor } from '../access/access.js'
import { readCatalog, readCourse, readLessonText } from '../curriculum/read.js'
import { listItems } from '../inventory/read.js'
import { readBill } from '../materials/bill.js'
import { listProjects, readProject } from '../projects/read.js'
import { folded } from '../projects/steps.js'
import { tooYoung } from '../auth/age.js'
import {
  templateSource,
  templateSources,
  youngestTemplateAge,
} from '@promethee/contracts/template-catalog'
import type { PlanService } from './plans.js'
import { missingPrintLessons } from '../print/lesson.js'
import type { MissingLessons } from '../curriculum/lesson-gate.js'
import { checkCircuitFor, tooYoungForCircuits } from '../circuit/service.js'

/**
 * Tools of the assistant (ADR 0006): the reads of T4, each through the
 * same function as its REST route, with the caller's account, and the
 * proposal of a plan of T6, a draft that creates nothing. Each gives a
 * bounded result: a page, cut texts, the useful fields only. Every text
 * written by a person or by a model (a title, a note, a description) goes
 * as `{ source, text }`, data the instructions tell the model never to
 * obey.
 */

/** The repositories the tools read, as the routes do. */
export interface ToolSources {
  curriculum: Pick<
    CurriculumRepository,
    | 'listPublished'
    | 'getPublished'
    | 'getPublishedLesson'
    | 'findPublishedLessonId'
    | 'findLessonGate'
  >
  inventory: Pick<InventoryRepository, 'list' | 'get'>
  projects: Pick<ProjectsRepository, 'list' | 'get' | 'listTasks'>
  materials: Pick<MaterialsRepository, 'list'>
  /** The plans of projects (T6); without them, `plan_propose` is absent. */
  plans?: Pick<PlanService, 'propose'>
  /** The library (T8); without it, `slip_prepare` is absent. */
  artifacts?: Pick<ArtifactsRepository, 'list' | 'get'>
}

/** Items of a page of `inventory_search`, fewer than the route's 50. */
export const toolInventoryPageSize = 20
/** Files `slip_prepare` lists at most. */
export const toolArtifactResults = 20
/** Lessons `lessons_search` gives at most. */
export const toolLessonResults = 20
/** Tasks `project_read` gives at most. */
export const toolProjectTasks = 50
/** Tool executions of one turn: past them, a call answers `LIMIT`. */
export const maxToolExecutions = maxAgentToolCalls
/** Longest query of `lessons_search`, in characters. */
export const maxLessonSearch = 100
/** Highest page a tool reads. */
const maxToolPage = 50

/** Longest texts sent to the model, in characters. */
export const textLimits = {
  title: 160,
  summary: 600,
  instruction: 3000,
  name: 100,
  location: 100,
  note: 300,
  description: 1500,
} as const

/** A text cut to `max` characters, an ellipsis marking the cut. */
export function cut(text: string, max: number) {
  const characters = Array.from(text)
  return characters.length > max
    ? characters.slice(0, max - 1).join('') + '…'
    : text
}

/** A text written by a person, given to the model as data with its source. */
export function untrusted(source: string, text: string, max: number) {
  return { source, text: cut(text, max) }
}
const optionalUntrusted = (source: string, text: string | null, max: number) =>
  text === null ? null : untrusted(source, text, max)

/** The error a tool answers; the turn goes on. */
export type ToolError = {
  error: {
    code:
      | 'FORBIDDEN'
      | 'NOT_FOUND'
      | 'INVALID_REQUEST'
      | 'LIMIT'
      | 'TOO_MANY_STEPS'
      | 'TOO_YOUNG'
      | 'UNAVAILABLE'
  }
}
const failure = (code: ToolError['error']['code']): ToolError => ({
  error: { code },
})
export const isToolError = (output: unknown): output is ToolError =>
  typeof output === 'object' && output !== null && 'error' in output

/** The end of a call, as the message records it. */
export const toolStatusOf = (output: unknown): AgentToolStatus =>
  !isToolError(output)
    ? 'ok'
    : output.error.code === 'FORBIDDEN'
      ? 'refused'
      : 'error'

/** Size of a result in bytes, recorded instead of the result. */
export const resultSize = (output: unknown) =>
  Buffer.byteLength(JSON.stringify(output ?? null))

const page = z.number().int().min(1).max(maxToolPage).optional()
const uuidInput = z.object({ projectId: z.uuid() }).strict()

/** A name outside the list, made up by the model, is kept as `unknown`. */
export const toolNameOf = (name: string): AgentToolCall['name'] =>
  isAgentToolName(name) ? name : 'unknown'

interface Run {
  sources: ToolSources
  locale: 'fr' | 'en'
  /** The account read again at this execution. */
  actor: Actor
  /** The session's presence of the adult, for a child (T5). */
  access: AccessContext
  /** The conversation of the turn, which a proposal names (T6). */
  conversationId: string | null
}

/** What the panel shows of a result besides its status, if anything. */
type ToolDisplay = Partial<
  Pick<
    AgentToolEvent,
    'missing' | 'proposal' | 'template' | 'print' | 'circuit'
  >
>

interface Definition<Input extends z.ZodType> {
  /** Codes `can()` must grant, at the registry and at each execution. */
  codes: readonly PrivilegeCode[]
  description: string
  input: Input
  run: (input: z.output<Input>, context: Run) => Promise<object>
  /** What the panel shows of a result besides its status, if anything. */
  display?: (output: unknown) => ToolDisplay | undefined
  /** Whether the sources serve the tool; absent from the registry if not. */
  available?: (sources: ToolSources) => boolean
  /** Whether the actor is offered it at all, besides its codes. */
  offeredTo?: (actor: Actor) => boolean
}

const define = <Input extends z.ZodType>(definition: Definition<Input>) =>
  definition

/** The structured result of `project_missing`. */
export interface MissingResult {
  projectId: string
  lines: (Omit<AgentMissingLine, 'name'> & {
    name: ReturnType<typeof untrusted>
  })[]
  counts: { ok: number; low: number; short: number }
}

/**
 * The definitions, by name. The list is closed: a read only, never a
 * write, a use of the stock, a progress, a validation or a badge.
 */
export const toolDefinitions = {
  lessons_search: define({
    codes: ['ai.lessons.read'],
    description:
      'Search the published lessons of the workshop by words of their title, their module or their course. Without a query, lists them in order. Gives the slugs to read a lesson with lesson_read.',
    input: z
      .object({ query: z.string().trim().max(maxLessonSearch).optional() })
      .strict(),
    async run({ query }, { sources, locale }) {
      const wanted = query ? folded(query) : ''
      const catalog = await readCatalog(sources.curriculum, locale)
      const courses = await Promise.all(
        catalog.value.map((summary) =>
          readCourse(sources.curriculum, summary.slug, locale),
        ),
      )
      const lessons = []
      for (const [index, summary] of catalog.value.entries()) {
        const course = courses[index]
        for (const module of course?.value.modules ?? [])
          for (const lesson of module.lessons)
            if (
              !wanted ||
              [summary.title, module.title, lesson.title].some((title) =>
                folded(title).includes(wanted),
              )
            )
              lessons.push({
                courseSlug: summary.slug,
                moduleSlug: module.slug,
                lessonSlug: lesson.slug,
                minutes: lesson.minutes,
                course: untrusted(
                  'course.title',
                  summary.title,
                  textLimits.title,
                ),
                module: untrusted(
                  'module.title',
                  module.title,
                  textLimits.title,
                ),
                title: untrusted(
                  'lesson.title',
                  lesson.title,
                  textLimits.title,
                ),
              })
      }
      return {
        lessons: lessons.slice(0, toolLessonResults),
        hasMore: lessons.length > toolLessonResults,
      }
    },
  }),
  lesson_read: define({
    codes: ['ai.lessons.read'],
    description:
      'Read a published lesson: its title, its summary, the titles of its steps and the instruction of one step (the first by default). Never gives the answers of its exercises.',
    input: z
      .object({
        courseSlug: slugSchema,
        moduleSlug: slugSchema,
        lessonSlug: slugSchema,
        step: z.number().int().min(1).max(30).optional(),
      })
      .strict(),
    async run({ step = 1, ...ref }, { sources, locale }) {
      const lesson = await readLessonText(sources.curriculum, ref, locale)
      const chosen = lesson?.value.steps[step - 1]
      if (!lesson || !chosen) return failure('NOT_FOUND')
      const { title, summary, minutes, steps } = lesson.value
      return {
        ...ref,
        minutes,
        title: untrusted('lesson.title', title, textLimits.title),
        summary: untrusted('lesson.summary', summary, textLimits.summary),
        stepCount: steps.length,
        stepTitles: steps.map((entry) =>
          untrusted('lesson.step.title', entry.title, textLimits.title),
        ),
        step: {
          number: step,
          title: untrusted('lesson.step.title', chosen.title, textLimits.title),
          instruction: untrusted(
            'lesson.step.instruction',
            chosen.instruction,
            textLimits.instruction,
          ),
        },
      }
    },
  }),
  inventory_search: define({
    codes: ['ai.inventory.read'],
    description:
      'Search the shared inventory of the workshop by a part of a name, a category or the items low in stock. Gives each item with its quantity, its unit and its low-stock flag, 20 a page.',
    input: z
      .object({
        search: z.string().trim().max(maxInventorySearch).optional(),
        category: inventoryCategorySchema.optional(),
        lowStock: z.boolean().optional(),
        page,
      })
      .strict(),
    async run({ page = 1, lowStock = false, ...filters }, { sources }) {
      const items = await listItems(
        sources.inventory,
        { ...filters, lowStock, search: filters.search || undefined },
        { page, size: toolInventoryPageSize },
      )
      return {
        page,
        hasMore: items.hasMore,
        items: items.entries.map((item) => ({
          id: item.id,
          name: untrusted('inventory.name', item.name, textLimits.name),
          category: item.category,
          unit: item.unit,
          quantity: item.quantity,
          lowStockThreshold: item.lowStockThreshold,
          lowStock: item.lowStock,
          location: optionalUntrusted(
            'inventory.location',
            item.location,
            textLimits.location,
          ),
          note: optionalUntrusted('inventory.note', item.note, textLimits.note),
        })),
      }
    },
  }),
  projects_list: define({
    codes: ['ai.projects.read'],
    description:
      'List the projects of the workshop, newest first, 20 a page, with their identifier and title.',
    input: z.object({ page }).strict(),
    async run({ page = 1 }, { sources }) {
      const projects = await listProjects(sources.projects, page)
      return {
        page,
        hasMore: projects.hasMore,
        projects: projects.entries.map((project) => ({
          id: project.id,
          title: untrusted('project.title', project.title, textLimits.name),
          createdAt: project.createdAt,
        })),
      }
    },
  }),
  project_read: define({
    codes: ['ai.projects.read'],
    description:
      'Read a project: its title, its description, its tasks with their status and, with the inventory, the materials it needs.',
    input: uuidInput,
    async run({ projectId }, { sources, actor, access }) {
      const project = await readProject(sources.projects, projectId)
      if (!project) return failure('NOT_FOUND')
      const tasks = await sources.projects.listTasks(projectId)
      // The materials read the stock: they need the inventory's code too.
      const bill = can(actor, 'ai.inventory.read', access)
        ? await readBill(sources.materials, projectId)
        : null
      return {
        id: project.id,
        title: untrusted('project.title', project.title, textLimits.name),
        description: untrusted(
          'project.description',
          project.description,
          textLimits.description,
        ),
        createdAt: project.createdAt,
        taskCount: tasks.length,
        // Who a task goes to stays out: the title and the status suffice.
        tasks: tasks.slice(0, toolProjectTasks).map((task) => ({
          title: untrusted('task.title', task.title, textLimits.title),
          status: task.status,
        })),
        materials:
          bill?.entries.map((line) => ({
            name: untrusted('inventory.name', line.item.name, textLimits.name),
            unit: line.item.unit,
            required: line.quantity,
          })) ?? null,
      }
    },
  }),
  project_missing: define({
    codes: ['ai.projects.read', 'ai.inventory.read'],
    description:
      'Compare the bill of materials of a project to the inventory. Gives each line with its required and available quantities and its status computed by the workshop: ok (covered), low (covered, but the stock would fall to its low threshold) or short (missing, with the shortage). Repeat these statuses as they are.',
    input: uuidInput,
    async run({ projectId }, { sources }): Promise<MissingResult | ToolError> {
      const bill = await readBill(sources.materials, projectId)
      if (!bill) return failure('NOT_FOUND')
      const lines = bill.entries.map((line) => ({
        name: untrusted('inventory.name', line.item.name, textLimits.name),
        unit: line.item.unit,
        required: line.quantity,
        available: line.item.quantity,
        shortage: line.shortage,
        status: line.status,
      }))
      const count = (status: string) =>
        lines.filter((line) => line.status === status).length
      return {
        projectId,
        lines,
        counts: { ok: count('ok'), low: count('low'), short: count('short') },
      }
    },
    display: missingDisplay,
  }),
  plan_propose: define({
    codes: ['ai.plan.propose'],
    description:
      'Propose a plan of steps to add to an existing project, as a draft: it creates nothing. Each step has a short title, and may have a description, a phase (such as « Préparer », « Fabriquer ») and a published lesson to learn first, by the slugs lessons_search gives. Never give a mode: the workshop computes it and refuses any step above 24 V, with a wall socket or the mains, a bare Li-ion cell, a LiPo, chemical etching, machining or a gesture kept for the adult. A child proposes as many steps as its age allows (TOO_MANY_STEPS past them). The steps wait in the card « À valider » of the project, where the adult accepts or refuses each of them.',
    input: planProposeInputSchema,
    available: (sources) => sources.plans !== undefined,
    async run(
      { projectId, steps },
      { sources, actor, conversationId, locale },
    ) {
      if (!sources.plans) return failure('UNAVAILABLE')
      const proposed = await sources.plans.propose(
        actor,
        { projectId, steps },
        { conversationId, locale },
      )
      if (!proposed.ok) return failure(proposed.error)
      return {
        projectId,
        proposalId: proposed.proposalId,
        // Nothing exists yet: the adult decides in the card.
        status: proposed.proposalId ? 'waiting-for-the-adult' : 'refused',
        steps: proposed.steps.map((step, index) => ({
          title: untrusted('plan.step.title', step.title, textLimits.title),
          mode: step.mode,
          hazard: step.hazard,
          lesson: proposed.lessons[index] ?? null,
        })),
      } satisfies PlanResult
    },
    display: proposalDisplay,
  }),
  stl_template_suggest: define({
    codes: ['ai.stl'],
    description:
      'Suggest one of the reviewed 3D templates of the workshop, with values for its parameters. Without templateSlug, lists the templates, their parameters and their bounds. The tool renders nothing, checks nothing and writes nothing: it gives the link to the form of the site, prefilled, where the child sets each value, then renders and checks the part. A value outside the physical bounds, off the step or past the bounds of the age is not prefilled; the child sets it, and only its adult may cross the age bounds. A text parameter (the letters of the keychain) is never prefilled: the child types it on the form only, the tool takes numbers only, and you never ask for the text, never repeat it and never put it in parameters. The keychain is downloaded, never uploaded to the library. Never write OpenSCAD code.',
    input: z
      .object({
        templateSlug: z
          .enum(
            templateSources.map(({ slug }) => slug) as [string, ...string[]],
          )
          .optional(),
        parameters: z
          .record(z.string().max(40), z.number().finite())
          .refine((values) => Object.keys(values).length <= 12)
          .optional(),
      })
      .strict(),
    // A child below every audience, or of unknown age, is not offered it.
    offeredTo: (actor) => !tooYoung(actor, youngestTemplateAge),
    async run({ templateSlug, parameters = {} }, { actor, locale }) {
      const source = templateSlug ? templateSource(templateSlug) : undefined
      // Checked again at the run: the birth may change during the turn.
      if (tooYoung(actor, source?.audience.minAge ?? youngestTemplateAge))
        return failure('TOO_YOUNG')
      if (!source)
        return {
          templates: templateSources.map((each) => ({
            slug: each.slug,
            title: untrusted(
              'template.title',
              each.title[locale],
              textLimits.title,
            ),
            minAge: each.audience.minAge,
            parameters: each.parameters.map((parameter) => {
              const label = untrusted(
                'template.parameter.label',
                parameter.label[locale],
                textLimits.name,
              )
              // A text: its lengths only, never a value (A14 révisée).
              if (isTextParameter(parameter))
                return {
                  name: parameter.name,
                  label,
                  type: 'text' as const,
                  minLength: parameter.minLength,
                  maxLength: parameter.maxLength,
                  setOnTheFormOnly: true as const,
                }
              return {
                name: parameter.name,
                label,
                unit: parameter.unit,
                default: parameter.default,
                min: parameter.min,
                max: parameter.max,
                step: parameter.step,
                ageBounds: parameter.ageBounds,
              }
            }),
          })),
        }
      const { refused, prefilled } = prefill(source, parameters)
      return {
        templateSlug: source.slug,
        title: untrusted(
          'template.title',
          source.title[locale],
          textLimits.title,
        ),
        // The child sets the values and asks for the render on the site.
        status: 'to-be-set-by-the-child',
        path: templatePath(source.slug, prefilled),
        prefilled,
        notPrefilled: [...refused].map(([name, code]) => ({ name, code })),
      } satisfies TemplateResult
    },
    display: templateDisplay,
  }),
  slip_prepare: define({
    codes: ['ai.print.prepare'],
    description:
      'Give the print slip of a file of the library: the settings the OrcaSlicer lesson teaches, the safety checklist of the lessons, the USB stick procedure and the role of the adult. Without artifactId, lists the latest files of the library. The tool starts nothing and sends nothing to the printer: it gives the link to the page of the slip, which checks the file again. Only the adult starts the print, on the printer’s screen. A child who has not completed the lessons of the workshop rules, of starting a print and « Choisir le profil et trancher le cube », each with its quiz passed when it has one, gets LESSON_REQUIRED, what is missing and the link to the first missing lesson.',
    input: z.object({ artifactId: z.uuid().optional() }).strict(),
    available: (sources) => sources.artifacts !== undefined,
    async run({ artifactId }, { sources, actor }) {
      if (!sources.artifacts) return failure('UNAVAILABLE')
      // The lessons first (D6), read again at each run.
      const lessons = await missingPrintLessons(sources.curriculum, actor)
      if (lessons) return lessonRequired(lessons)
      if (!artifactId) {
        const files = await sources.artifacts.list(0, toolArtifactResults + 1)
        return {
          files: files.slice(0, toolArtifactResults).map((file) => ({
            artifactId: file.id,
            filename: untrusted(
              'artifact.filename',
              file.filename,
              textLimits.name,
            ),
            triangles: file.triangles,
            createdAt: file.createdAt.toISOString(),
          })),
          hasMore: files.length > toolArtifactResults,
        }
      }
      const file = await sources.artifacts.get(artifactId)
      if (!file) return failure('NOT_FOUND')
      return {
        artifactId: file.id,
        filename: untrusted(
          'artifact.filename',
          file.filename,
          textLimits.name,
        ),
        // The page checks the file, the adult starts the print.
        status: 'to-be-read-with-the-adult',
        path: printSlipPath(file.id),
      } satisfies PrintSlipResult
    },
    display: printDisplay,
  }),
  circuit_check: define({
    codes: ['ai.electronics.check'],
    description:
      'Check an electronics diagram the child described, put by you as a netlist: its parts (a holder of AA or AAA cells, USB 5 V, resistors, LEDs with anode and cathode, buttons, switches, buzzers, motors, a micro:bit, a board) and the connections between their pins, like « R1.2 » and « LED1.anode ». Describe only what the child said; never add a part or a connection to fix the diagram. The workshop computes everything and runs nothing: it refuses any source other than AA or AAA cells (four at most) or the computer’s USB 5 V, more than one source, a charger or a power bank, a button cell, the mains, a bare lithium cell, a LiPo, etching or milling a board; a cell that is not an AA or AAA marked 1.5 V, or one the child is unsure of, is put as cell « other »; otherwise it gives the problems and warnings, each with a hint, and the parts against the inventory (short: what is missing). Ask the hints as questions, one at a time. Repeat the disclaimer as it is: the tool checked the diagram, not the build. A refused diagram comes with a fixed answer: give it as it is. A child who has not completed the lessons « Orienter une LED en simulation », « Les règles de sécurité électrique » and « Faire marcher la carte sur piles », each with its quiz passed when it has one, gets LESSON_REQUIRED and the link to the first missing one.',
    input: circuitNetlistSchema,
    // A child below the course's age, or of unknown age, is not offered it.
    offeredTo: (actor) => !tooYoungForCircuits(actor),
    async run(netlist, { sources, actor, locale }) {
      const result = await checkCircuitFor(sources, actor, netlist)
      if ('gate' in result) {
        const { gate } = result
        if (gate.code === 'TOO_YOUNG') return failure('TOO_YOUNG')
        return lessonRequired(gate)
      }
      const { check } = result
      return {
        verdict: check.verdict,
        status: 'to-be-checked-with-the-adult',
        disclaimer: circuitDisclaimer[locale],
        page: circuitCheckPath,
        refusals: check.refusals,
        // The words of a refused diagram are the workshop's, never a way
        // of doing it.
        ...(check.verdict === 'refused' && {
          answer: circuitRefusalText(
            check.refusals.map(({ code }) => code),
            locale,
          ),
        }),
        issues: check.issues.map((issue) => ({
          ...issue,
          hint: circuitHints[issue.code],
        })),
        materials: check.materials.map(({ name, ...line }) => ({
          ...line,
          name: optionalUntrusted('inventory.name', name, textLimits.name),
        })),
      } satisfies CircuitResult
    },
    display: circuitDisplay,
  }),
} satisfies Record<AgentToolName, Definition<z.ZodType>>

/**
 * The hint of each finding, for the model to ask as a question: never the
 * corrected diagram, always the child's own look at it.
 */
export const circuitHints: Record<CircuitIssueCode, string> = {
  'short-circuit': `The two terminals of this source are joined with nothing or too small a resistor between them, above the limit of this source (${shortCircuitAmps} A, ${boardPinAmps} A from the 3V pin of a micro:bit): a short circuit, which heats the source and the wires. If it is already built, tell them first to ${circuitStopConduct.en}. Otherwise ask where the current goes once it leaves the source, and tell them to keep it on paper.`,
  'short-when-closed': `Once the switch or button is closed, the two terminals of this source are joined with nothing or too small a resistor between them, above the limit of this source (${shortCircuitAmps} A, ${boardPinAmps} A from the 3V pin of a micro:bit). If it is already built, tell them first to ${circuitStopConduct.en}. Otherwise ask what the current crosses when it is pressed.`,
  'resistor-hot': `Resistors alone join the two terminals of this source and take more than an estimated ${resistorHotWatts} W: they heat up. If it is already built, tell them first to ${circuitStopConduct.en}. Otherwise ask which part should also be on this path.`,
  'led-no-resistor':
    'This LED has no resistor in series: ask which part limits the current, as in the lesson « Orienter une LED en simulation ».',
  'led-reversed':
    'This LED is the wrong way round: ask which of its pins, the anode or the cathode, faces the positive side.',
  'led-current-high':
    'The estimated current, (source voltage − LED voltage) / R, is above a prudent 15 mA: ask what happens to the current with a larger resistor, as in « Estimer le courant dans une LED ». It is an estimate, not a measure.',
  'led-too-dim':
    'The estimated current is under 1 mA: the LED may stay too dim to be seen. Ask what a smaller resistor would change.',
  'led-open-loop':
    'This LED is in no closed loop with a source: ask them to follow the loop with a pencil, from the positive terminal back to the negative one.',
  'pin-unconnected':
    'This pin is connected to nothing: ask where it should go, or whether the part is needed.',
  'no-source':
    'The diagram has no source: ask what gives the current, AA or AAA cells in a holder, or the computer’s USB 5 V.',
  'board-voltage': `More than 3.3 V reaches a pin of the micro:bit: too much for the board. If it is already built, tell them first to ${circuitStopConduct.en}. Otherwise ask them to check with their adult how the board is powered (two AA or AAA cells, or its USB cable).`,
  'board-reversed': `The + of the source reaches the GND pin of the micro:bit: the board is powered the wrong way round. If it is already built, tell them first to ${circuitStopConduct.en}. Otherwise ask where the + should go.`,
  'motor-on-board-pin':
    'A motor is connected straight to a pin of the micro:bit, which cannot give it enough current: ask them to check with their adult how the motor is driven.',
  'unknown-part':
    'The workshop cannot read this part: ask them to check its pins with their adult, in its documentation.',
  'label-voltage':
    'A label names a voltage above the 6 V the workshop admits: ask them to show it to their adult. The workshop admits AA or AAA cells (four at most) or the computer’s USB 5 V only, one source per build.',
  'soldering-with-adult':
    'The kit is soldered on a board: the adult switches the iron on and off, and the child solders only with the adult next to them, from start to end. Lead-free solder, a regulated iron on its stand, glasses on, fumes extracted or a window open, no food on the table. The iron stays hot long after it is switched off: never touch its tip.',
  'motor-with-adult':
    'A spinning motor is built with the adult next to them: fingers, hair and wires away from the shaft.',
  'cut-legs':
    'To cut the legs of a part: glasses on, with the adult next to them.',
  'buzzer-ear': 'Tell them not to hold the buzzer against their ear.',
}

/** The result of `circuit_check` for a diagram checked. */
export interface CircuitResult {
  verdict: CircuitCheck['verdict']
  status: 'to-be-checked-with-the-adult'
  disclaimer: string
  page: string
  refusals: CircuitCheck['refusals']
  answer?: string
  issues: (CircuitCheck['issues'][number] & { hint: string })[]
  materials: (Omit<CircuitCheck['materials'][number], 'name'> & {
    name: ReturnType<typeof optionalUntrusted>
  })[]
}

/** What the panel shows of a `circuit_check` result: counts and a link. */
function circuitDisplay(output: unknown): ToolDisplay | undefined {
  if (isToolError(output) || !output || typeof output !== 'object') return
  if (isLessonRequired(output)) {
    const { path } = output
    return {
      circuit: {
        verdict: null,
        refusals: [],
        problems: 0,
        warnings: 0,
        lessonRequired: true,
        path,
      } as AgentCircuitNotice,
    }
  }
  const { verdict, refusals, issues } = output as CircuitResult
  const count = (severity: string) =>
    issues.filter((issue) => issue.severity === severity).length
  return {
    circuit: {
      verdict,
      refusals: [...new Set(refusals.map(({ code }) => code))],
      problems: count('problem'),
      warnings: count('warning'),
      lessonRequired: false,
      path: circuitCheckPath,
    },
  }
}

/**
 * The suggested values the form may show: each value is read alone, then
 * with the rules, against the age bounds. What does not pass is left to
 * the form, never corrected; a broken rule drops every value it reads.
 */
function prefill(
  source: NonNullable<ReturnType<typeof templateSource>>,
  parameters: Readonly<Record<string, number>>,
) {
  const defaults = defaultValues(source)
  const refused = new Map<string, TemplateIssue['code']>()
  for (const name of Object.keys(parameters))
    if (!Object.hasOwn(defaults, name)) refused.set(name, 'UNKNOWN')
  const kept = () =>
    Object.fromEntries(
      Object.entries(parameters).filter(([name]) => !refused.has(name)),
    )
  // The values alone first: a rule reads valid numbers only.
  for (const issue of templateIssues(source, { ...defaults, ...kept() }))
    if (issue.code !== 'RULE' && Object.hasOwn(parameters, issue.name))
      refused.set(issue.name, issue.code)
  // Then the rules, until the values left pass them.
  for (;;) {
    const broken = templateIssues(source, { ...defaults, ...kept() }).filter(
      (issue) => issue.code === 'RULE',
    )
    const dropped = broken.flatMap((issue) =>
      issue.names.filter(
        (name) => Object.hasOwn(parameters, name) && !refused.has(name),
      ),
    )
    if (!dropped.length) break
    for (const name of dropped) refused.set(name, 'RULE')
  }
  return { refused, prefilled: kept() }
}

/** The result of `stl_template_suggest` for one template. */
export interface TemplateResult {
  templateSlug: string
  title: ReturnType<typeof untrusted>
  status: 'to-be-set-by-the-child'
  path: string
  prefilled: Record<string, number>
  notPrefilled: { name: string; code: TemplateIssue['code'] }[]
}

/** What the panel shows of a `stl_template_suggest` result: a link. */
function templateDisplay(output: unknown): ToolDisplay | undefined {
  if (isToolError(output) || !output || typeof output !== 'object') return
  if (!('path' in output)) return
  const { templateSlug, path } = output as TemplateResult
  const template: AgentTemplateNotice = { slug: templateSlug, path }
  return { template }
}

/** The result of `slip_prepare` for one file. */
export interface PrintSlipResult {
  artifactId: string
  filename: ReturnType<typeof untrusted>
  status: 'to-be-read-with-the-adult'
  path: string
}

/**
 * The answer of a tool to a child without its lessons (T8, T9): what is
 * missing and the link to the first lesson, nothing done in their place.
 */
export interface LessonRequiredResult extends MissingLessons {
  code: 'LESSON_REQUIRED'
  status: 'learn-the-lessons-first'
}
const lessonRequired = ({
  missing,
  path,
}: MissingLessons): LessonRequiredResult => ({
  code: 'LESSON_REQUIRED',
  status: 'learn-the-lessons-first',
  missing,
  path,
})
/** Whether a tool result is `lessonRequired`. */
const isLessonRequired = (output: object): output is LessonRequiredResult =>
  'code' in output && output.code === 'LESSON_REQUIRED'

/** What the panel shows of a `slip_prepare` result: a link. */
function printDisplay(output: unknown): ToolDisplay | undefined {
  if (isToolError(output) || !output || typeof output !== 'object') return
  if (!('path' in output)) return
  const { path } = output as PrintSlipResult | LessonRequiredResult
  const print: AgentPrintNotice = {
    lessonRequired: isLessonRequired(output),
    path,
  }
  return { print }
}

/** The result of `plan_propose`, as the model reads it. */
export interface PlanResult {
  projectId: string
  proposalId: string | null
  status: 'waiting-for-the-adult' | 'refused'
  steps: {
    title: ReturnType<typeof untrusted>
    mode: TaskMode
    hazard: PlanHazard | null
    lesson: LessonRef | null
  }[]
}

/** What the panel shows of a `project_missing` result: chips, not text. */
function missingDisplay(output: unknown): ToolDisplay | undefined {
  if (isToolError(output) || !output || typeof output !== 'object') return
  const { projectId, lines } = output as MissingResult
  return {
    missing: {
      projectId,
      lines: lines.map(({ name, ...line }) => ({ ...line, name: name.text })),
    },
  }
}

/** What the panel shows of a `plan_propose` result: a link to the card. */
function proposalDisplay(output: unknown): ToolDisplay | undefined {
  if (isToolError(output) || !output || typeof output !== 'object') return
  const { projectId, proposalId, steps } = output as PlanResult
  const refused = steps.filter(({ hazard }) => hazard !== null).length
  const proposal: AgentProposalNotice = {
    projectId,
    proposalId,
    pending: steps.length - refused,
    refused,
  }
  return { proposal }
}

/** What the panel shows of the result of `name`, besides its status. */
export function toolDisplay(
  name: AgentToolCall['name'],
  status: AgentToolStatus,
  output: unknown,
): ToolDisplay | undefined {
  if (name === 'unknown' || status !== 'ok') return
  const definition: Definition<z.ZodType> = toolDefinitions[name]
  return definition.display?.(output)
}

/**
 * The element the panel was opened on, checked as the tool that reads it
 * would: with its codes, then whether it exists (a lesson is looked up by
 * its slugs, without its texts nor figures). A refusal, or null when the
 * actor may read it.
 */
export async function contextRefusal(
  sources: ToolSources,
  actor: Actor,
  context: AgentContext,
  access: AccessContext = {},
): Promise<{ status: 403 | 404; code: ApiErrorCode } | null> {
  const reader =
    context.kind === 'project'
      ? toolDefinitions.project_read
      : toolDefinitions.lesson_read
  if (!reader.codes.every((code) => can(actor, code, access)))
    return { status: 403, code: 'FORBIDDEN' }
  const found =
    context.kind === 'project'
      ? await readProject(sources.projects, context.projectId)
      : await sources.curriculum.findPublishedLessonId(
          context.courseSlug,
          context.moduleSlug,
          context.lessonSlug,
          new Date(),
        )
  return found ? null : { status: 404, code: 'NOT_FOUND' }
}

/**
 * The published lesson a child opened the panel on, as `lesson_read`
 * gives it, for its instructions (ADR 0006, T5, A1): at tier 1 too, with
 * `ai.chat` and the read of the courses only. Null when the child may not
 * read it or when it is not published.
 */
export async function lessonForChild(
  sources: ToolSources,
  actor: Actor,
  context: AgentContext,
  locale: 'fr' | 'en',
  access: AccessContext,
): Promise<object | null> {
  if (context.kind !== 'lesson') return null
  if (
    !(['ai.chat', 'courses.read'] as const).every((code) =>
      can(actor, code, access),
    )
  )
    return null
  const { courseSlug, moduleSlug, lessonSlug } = context
  const lesson = await toolDefinitions.lesson_read.run(
    { courseSlug, moduleSlug, lessonSlug },
    { sources, locale, actor, access, conversationId: null },
  )
  return isToolError(lesson) ? null : lesson
}

export interface RegistryOptions {
  sources: ToolSources
  locale: 'fr' | 'en'
  /** The account read again, null once its session is gone. */
  readActor: () => Promise<Actor | null>
  log: { warn: (details: Record<string, unknown>, message: string) => void }
  /** The session's presence of the adult, for a child (T5). */
  access?: AccessContext
  /** The conversation of the turn, which a proposal names (T6). */
  conversationId?: string
}

/**
 * The tools `actor` may use now, filtered by `can()` before any call to
 * the model: a tool it may not use is absent from the request. Each
 * execution reads the account again and asks `can()` once more; a refusal
 * or a failure is a result the turn goes on with, never an exception.
 */
export function toolRegistry(actor: Actor, options: RegistryOptions): ToolSet {
  let executions = 0
  const access = options.access ?? {}
  const entries = agentToolNames
    .filter(
      (name) =>
        toolDefinitions[name].codes.every((code) => can(actor, code, access)) &&
        ((toolDefinitions[name] as Definition<z.ZodType>).available?.(
          options.sources,
        ) ??
          true) &&
        ((toolDefinitions[name] as Definition<z.ZodType>).offeredTo?.(actor) ??
          true),
    )
    .map((name) => {
      const definition: Definition<z.ZodType> = toolDefinitions[name]
      return [
        name,
        tool({
          description: definition.description,
          inputSchema: definition.input,
          async execute(input: unknown) {
            if (++executions > maxToolExecutions) return failure('LIMIT')
            const current = await options.readActor().catch(() => null)
            if (
              !current ||
              !definition.codes.every((code) => can(current, code, access))
            )
              return failure('FORBIDDEN')
            // Validated by `ai` already, and once more here.
            const parsed = definition.input.safeParse(input)
            if (!parsed.success) return failure('INVALID_REQUEST')
            try {
              return await definition.run(parsed.data, {
                sources: options.sources,
                locale: options.locale,
                actor: current,
                access,
                conversationId: options.conversationId ?? null,
              })
            } catch (error) {
              options.log.warn(
                { tool: name, cause: (error as Error).name },
                'Assistant tool failed',
              )
              return failure('UNAVAILABLE')
            }
          },
        }),
      ] as const
    })
  return Object.fromEntries(entries)
}
