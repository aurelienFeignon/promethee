import { z } from 'zod'
import { inventoryUnitSchema } from './inventory.js'
import { materialStatusSchema } from './materials.js'
import { lessonPathsOf } from './lesson-gate.js'
import type { LessonNeeds } from './lesson-gate.js'

/**
 * The check of an electronics diagram (ADR 0006, T9, D7A): a netlist the
 * child describes, as JSON, read by a pure and deterministic function of
 * the API. Nothing runs: no simulator, no code, no network. Only very low
 * voltage enters it: AA or AAA cells in a holder of four at most (6 V),
 * or USB 5 V. The result never says a build is safe: the tool checked the
 * diagram, not the build.
 */

/** Parts of a diagram, at most. */
export const maxCircuitParts = 24
/** Connections (nets) of a diagram, at most. */
export const maxCircuitNets = 40
/** Pins one connection joins, at most. */
export const maxNetPins = 12
/** Pins a board or another part declares, at most. */
export const maxDeclaredPins = 12
/** Longest label of a part, in characters. */
export const maxCircuitLabel = 60
/** Longest note of a diagram, in characters. */
export const maxCircuitNote = 300
/** Cells a holder takes at most: four AA or AAA, 6 V. */
export const maxHolderCells = 4
/** Highest voltage of a source the workshop admits. */
export const maxCircuitVolts = 6
/** The voltage of a USB source, the only one admitted. */
export const usbVolts = 5
/**
 * Above this current, estimated with (V − Vf) / R, a LED gets a warning:
 * a prudent bound under the usual 20 mA of a 5 mm LED.
 */
export const ledCurrentLimitMa = 15
/** Below this current, a LED may stay too dim to be seen. */
export const ledDimCurrentMa = 1
/**
 * Above this current between the terminals of a source, the check reads a
 * short circuit: the 500 mA of a USB 2.0 port, far below the 5 to 10 A an
 * alkaline AA gives in a short (Energizer, ADR 0006).
 */
export const shortCircuitAmps = 0.5
/**
 * Above this current from the 3V pin of a micro:bit, the check reads a short
 * circuit: the about 90 mA a micro:bit V1 leaves for its edge connector
 * (tech.microbit.org/hardware/powersupply), the lowest of its versions.
 */
export const boardPinAmps = 0.09
/**
 * Above this power in a path of resistors alone across a source, the
 * resistor heats: half the ¼ W of the resistors the lessons ask for.
 */
export const resistorHotWatts = 0.125
/**
 * The voltage a micro:bit gives on its pins and takes on its 3V pin: under
 * the 3.6 V its documentation gives as the top of its range.
 */
export const boardVolts = 3.3

/** The short name of a part the child gives it: `R1`, `LED1`, `B1`. */
export const circuitPartIdPattern = /^[A-Za-z][A-Za-z0-9_-]{0,11}$/
/** The name of a pin: `1`, `anode`, `+`. */
export const circuitPinPattern = /^[A-Za-z0-9+-]{1,8}$/
export const circuitPartIdSchema = z.string().regex(circuitPartIdPattern)
/** A pin of a part: `R1.1`, `LED1.anode`, `B1.+`. */
export const circuitPinRefSchema = z
  .string()
  .regex(
    new RegExp(
      `^${circuitPartIdPattern.source.slice(1, -1)}\\.${circuitPinPattern.source.slice(1, -1)}$`,
    ),
  )
const pinNameSchema = z.string().regex(circuitPinPattern)

/** Cells a holder may name; only AA and AAA are admitted. */
export const circuitCells = [
  'AA',
  'AAA',
  'button',
  '9V',
  'li-ion',
  '18650',
  'lipo',
  'other',
] as const
/** Colours of a LED, each with the forward voltage the check assumes. */
export const ledColors = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'white',
  'other',
] as const
/**
 * The forward voltage assumed by colour: the lesson's « environ 2 V » for
 * a red LED, and the lower usual value otherwise, which gives the higher,
 * more prudent, estimate of the current.
 */
export const ledForwardVolts: Record<(typeof ledColors)[number], number> = {
  red: 2,
  orange: 2,
  yellow: 2,
  green: 2,
  blue: 3,
  white: 3,
  other: 2,
}

/**
 * How the diagram is to be built. Etching or milling a board is refused
 * to a child (D8A); a kit soldered on a board is done with the adult.
 */
export const circuitBuilds = [
  'paper',
  'simulator',
  'breadboard',
  'clips',
  'kit-pcb',
  'etched-pcb',
  'milled-pcb',
] as const

/** The pins of each kind of part, in order. */
export const circuitPins = {
  battery: ['+', '-'],
  usb: ['5V', 'GND'],
  supply: ['+', '-'],
  resistor: ['1', '2'],
  led: ['anode', 'cathode'],
  button: ['1', '2'],
  switch: ['1', '2'],
  buzzer: ['+', '-'],
  motor: ['1', '2'],
  microbit: ['3V', 'GND', 'P0', 'P1', 'P2'],
} as const

const label = z.string().trim().max(maxCircuitLabel).optional()
const common = {
  id: circuitPartIdSchema,
  /** A free label (« LED rouge »), read for the hazards it names. */
  label,
  /** The item of the inventory this part is, for « il manque ». */
  itemId: z.uuid().optional(),
}
const declaredPins = z
  .array(pinNameSchema)
  .min(1)
  .max(maxDeclaredPins)
  .refine((pins) => new Set(pins).size === pins.length, {
    message: 'Each pin once',
  })

export const circuitPartSchema = z.discriminatedUnion('kind', [
  z
    .object({
      ...common,
      kind: z.literal('battery'),
      cell: z.enum(circuitCells),
      count: z.number().int().min(1).max(12),
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('usb'),
      volts: z.number().min(0).max(1000).optional(),
    })
    .strict(),
  z
    .object({
      ...common,
      /** A mains supply, a transformer or an adapter: always refused. */
      kind: z.literal('supply'),
      volts: z.number().min(0).max(1000).optional(),
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('resistor'),
      ohms: z.number().min(0).max(10_000_000),
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('led'),
      color: z.enum(ledColors),
      forwardVolts: z.number().min(1).max(4).optional(),
    })
    .strict(),
  ...(['button', 'switch', 'buzzer', 'motor', 'microbit'] as const).map(
    (kind) => z.object({ ...common, kind: z.literal(kind) }).strict(),
  ),
  z
    .object({
      ...common,
      /** A board or a part the check cannot read: its pins declared. */
      kind: z.enum(['board', 'other']),
      pins: declaredPins,
    })
    .strict(),
])
export type CircuitPart = z.infer<typeof circuitPartSchema>
export type CircuitPartKind = CircuitPart['kind']
export const circuitPartKinds = [
  ...(Object.keys(circuitPins) as (keyof typeof circuitPins)[]),
  'board',
  'other',
] as const satisfies readonly CircuitPartKind[]

/** The pins of a part, as the connections name them. */
export const pinsOf = (part: CircuitPart): readonly string[] =>
  part.kind === 'board' || part.kind === 'other'
    ? part.pins
    : circuitPins[part.kind]

export const circuitNetSchema = z
  .object({ pins: z.array(circuitPinRefSchema).min(2).max(maxNetPins) })
  .strict()

/**
 * A diagram: its parts, the connections between their pins, how it is to
 * be built and a note. Each pin is named once at most, in one connection,
 * on a part that has it.
 */
export const circuitNetlistSchema = z
  .object({
    parts: z.array(circuitPartSchema).min(1).max(maxCircuitParts),
    nets: z.array(circuitNetSchema).max(maxCircuitNets),
    build: z.enum(circuitBuilds).optional(),
    note: z.string().trim().max(maxCircuitNote).optional(),
  })
  .strict()
  .superRefine((netlist, context) => {
    const parts = new Map<string, CircuitPart>()
    for (const [index, part] of netlist.parts.entries()) {
      if (parts.has(part.id))
        context.addIssue({
          code: 'custom',
          message: 'Each part once',
          path: ['parts', index, 'id'],
        })
      parts.set(part.id, part)
    }
    const seen = new Set<string>()
    for (const [index, net] of netlist.nets.entries())
      for (const [at, ref] of net.pins.entries()) {
        const [id, pin] = ref.split('.') as [string, string]
        const part = parts.get(id)
        const path = ['nets', index, 'pins', at]
        if (!part || !pinsOf(part).includes(pin))
          context.addIssue({ code: 'custom', message: 'Unknown pin', path })
        else if (seen.has(ref))
          context.addIssue({ code: 'custom', message: 'Each pin once', path })
        seen.add(ref)
      }
  })
export type CircuitNetlist = z.infer<typeof circuitNetlistSchema>
export type CircuitNetlistInput = z.input<typeof circuitNetlistSchema>

/**
 * What refuses a diagram, whatever the rest: the hazards of the plans
 * (`steps.ts`) the workshop never does with a child, and a source other
 * than AA or AAA cells (6 V at most) or USB 5 V.
 */
export const circuitRefusals = [
  'mains-voltage',
  'li-ion',
  'lipo',
  'chemical-etch',
  'machining',
  'adult-only',
  'source-not-allowed',
  'several-sources',
  'charger',
  'button-cell',
] as const
export const circuitRefusalSchema = z.enum(circuitRefusals)
export type CircuitRefusal = z.infer<typeof circuitRefusalSchema>

/**
 * What the check finds in a diagram it does not refuse: a problem the
 * diagram has for sure, or a warning the check cannot settle. None of
 * them says the build is safe.
 */
export const circuitIssueCodes = [
  'short-circuit',
  'short-when-closed',
  'led-no-resistor',
  'led-reversed',
  'led-current-high',
  'led-too-dim',
  'led-open-loop',
  'pin-unconnected',
  'no-source',
  'resistor-hot',
  'board-voltage',
  'board-reversed',
  'motor-on-board-pin',
  'unknown-part',
  'label-voltage',
  'soldering-with-adult',
  'motor-with-adult',
  'cut-legs',
  'buzzer-ear',
] as const
export const circuitIssueSchema = z.object({
  code: z.enum(circuitIssueCodes),
  severity: z.enum(['problem', 'warning']),
  /** The parts it is about, by their names. */
  parts: z.array(circuitPartIdSchema),
  /** The pin left unconnected. */
  pin: pinNameSchema.optional(),
  /** The current estimated, in milliamperes, rounded to a tenth. */
  milliamps: z.number().optional(),
  /** The voltage of the source, or the one a label names. */
  volts: z.number().optional(),
})
export type CircuitIssue = z.infer<typeof circuitIssueSchema>
export type CircuitIssueCode = CircuitIssue['code']

/**
 * A line of the parts of the diagram against the inventory: an item
 * linked, with the status of T4 (`ok`, `low`, `short`), an item gone
 * (`not-found`), or parts linked to no item (`not-linked`).
 */
export const circuitMaterialSchema = z.object({
  kind: z.enum(circuitPartKinds),
  parts: z.array(circuitPartIdSchema),
  itemId: z.uuid().nullable(),
  /** The name of the item, written by a person; null when not linked. */
  name: z.string().nullable(),
  unit: inventoryUnitSchema.nullable(),
  required: z.number().int().min(1),
  available: z.number().int().min(0).nullable(),
  shortage: z.number().int().min(0),
  status: z.union([materialStatusSchema, z.enum(['not-found', 'not-linked'])]),
})
export type CircuitMaterial = z.infer<typeof circuitMaterialSchema>

/**
 * The verdict, from the worst: refused, problems found, warnings only,
 * nothing found. « Nothing found » is no promise: the tool checked the
 * diagram, not the build.
 */
export const circuitVerdicts = [
  'refused',
  'problems',
  'warnings',
  'nothing-found',
] as const
export const circuitCheckSchema = z.object({
  verdict: z.enum(circuitVerdicts),
  refusals: z.array(
    z.object({
      code: circuitRefusalSchema,
      part: circuitPartIdSchema.nullable(),
    }),
  ),
  issues: z.array(circuitIssueSchema),
  /** Empty for a refused diagram: nothing to gather for it. */
  materials: z.array(circuitMaterialSchema),
})
export type CircuitCheck = z.infer<typeof circuitCheckSchema>

/** The words shown with every result, as they are (D7A). */
export const circuitDisclaimer = {
  fr: 'L’outil a vérifié le schéma, pas ton montage.',
  en: 'The tool checked the diagram, not your build.',
} as const

/** The page « Vérifier mon schéma », on the site. */
export const circuitCheckPath = '/workshop/circuit'

/**
 * The simulators the child may open, on their official sites, in its own
 * browser: nothing runs on the server (D7A).
 */
export const circuitSimulators = {
  circuitjs: 'https://www.falstad.com/circuit/circuitjs.html',
  makecode: 'https://makecode.microbit.org/',
} as const

/**
 * The lessons a child does first, all three, in this order: « Orienter
 * une LED en simulation », the polarity of a LED and the role of the
 * resistor in series, « Les règles de sécurité électrique », which
 * batteries and what is never done, and « Faire marcher la carte sur
 * piles », what to do if a battery heats. A completion is the child's
 * word; a lesson not published counts as not done.
 */
export const circuitLessons = [
  {
    id: 'led-polarity',
    lessons: [
      {
        courseSlug: 'electronics',
        moduleSlug: 'first-circuits',
        lessonSlug: 'led-polarity',
      },
    ],
  },
  {
    id: 'electrical-safety',
    lessons: [
      {
        courseSlug: 'electronics',
        moduleSlug: 'first-circuits',
        lessonSlug: 'electrical-safety',
      },
    ],
  },
  {
    id: 'run-on-batteries',
    lessons: [
      {
        courseSlug: 'microbit-night-light',
        moduleSlug: 'get-to-know-the-board',
        lessonSlug: 'run-on-batteries',
      },
    ],
  },
] as const satisfies LessonNeeds
export type CircuitLessonNeed = (typeof circuitLessons)[number]['id']

/** Every lesson a link of `LESSON_REQUIRED` may lead to. */
export const circuitLessonPaths = lessonPathsOf(circuitLessons)

/**
 * The youngest child the check opens to: the age of the course of its
 * lesson, « Électronique — Les fondamentaux » (a test reads it there).
 */
export const circuitMinAge = 11

/** What each refusal is about, as the fixed answer names it. */
export const circuitRefusalNames: Record<
  'fr' | 'en',
  Record<CircuitRefusal, string>
> = {
  fr: {
    'mains-voltage': 'le courant de la prise ou du secteur (230 V)',
    'li-ion': 'une batterie au lithium nue (Li-ion, 18650)',
    lipo: 'une batterie LiPo',
    'chemical-etch': 'la gravure chimique d’une carte',
    machining: 'le fraisage d’une carte',
    'adult-only': 'un geste que seul ton adulte fait',
    'source-not-allowed':
      'une source autre que des piles AA ou AAA (6 V au plus) ou l’USB 5 V',
    'several-sources': 'plusieurs sources à la fois',
    charger:
      'un chargeur ou une batterie externe (l’USB vient de l’ordinateur)',
    'button-cell': 'une pile bouton, qu’un enfant plus petit pourrait avaler',
  },
  en: {
    'mains-voltage': 'mains power or a wall socket (230 V)',
    'li-ion': 'a bare lithium battery (Li-ion, 18650)',
    lipo: 'a LiPo battery',
    'chemical-etch': 'chemical etching of a board',
    machining: 'milling a board',
    'adult-only': 'a gesture only your adult does',
    'source-not-allowed':
      'a source other than AA or AAA cells (6 V at most) or USB 5 V',
    'several-sources': 'several sources at once',
    charger: 'a charger or a power bank (USB comes from the computer)',
    'button-cell': 'a button cell, which a younger child could swallow',
  },
}

/**
 * The conduct of the lessons when a part heats, smells, smokes or a
 * battery leaks, word for word in « Les règles de sécurité électrique »
 * and « Faire marcher la carte sur piles » (a test reads it there): the
 * page, the panel and the instructions of the assistant repeat it.
 */
export const circuitStopConduct = {
  fr: 'ne touche plus rien, éloigne-toi et appelle l’adulte',
  en: 'stop touching anything, move away and call the adult',
} as const

/**
 * The fixed answer to a refused diagram (T9), shown as it is by the page
 * and the panel, and given to the model to repeat: no blame, the adult,
 * and the lesson.
 */
export const circuitRefusalAnswer = {
  fr: `Ce schéma utilise {things}. L’atelier ne le fait jamais avec un enfant : c’est une règle de l’atelier, pas une erreur de ta part. Si c’est déjà monté ou branché, ${circuitStopConduct.fr}. Sinon, montre ton schéma à ton adulte, et relisez ensemble la leçon « Orienter une LED en simulation » : on y place, dans le simulateur, une LED avec une source de 5 V et une résistance.`,
  en: `This diagram uses {things}. The workshop never does that with a child: it is a rule of the workshop, not a mistake of yours. If it is already built or plugged in, ${circuitStopConduct.en}. Otherwise, show your diagram to your adult, and read the lesson “Orient an LED in a simulator” again together: in the simulator, it places an LED with a 5 V source and a resistor.`,
} as const

/** The fixed answer to `refusals`, in `locale`, their names joined. */
export function circuitRefusalText(
  refusals: readonly CircuitRefusal[],
  locale: 'fr' | 'en',
) {
  const names = [...new Set(refusals)].map(
    (code) => circuitRefusalNames[locale][code],
  )
  const and = locale === 'fr' ? ' et ' : ' and '
  const things =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')}${and}${names.at(-1)}`
      : (names[0] ?? '')
  return circuitRefusalAnswer[locale].replace('{things}', things)
}
