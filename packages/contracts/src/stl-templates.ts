import { z } from 'zod'
import { slugSchema } from './curriculum.js'

/**
 * Reviewed OpenSCAD templates whose parameters the child sets (ADR 0006,
 * « Fabrication et électronique », T7). A template is a `.scad` file and
 * its sheet, `content/stl-templates/<slug>.json`, in French and English.
 * The site renders it in the browser with the pinned OpenSCAD build; the
 * API never runs a `.scad`.
 */

/** The OpenSCAD build the templates target, pinned and self-hosted. */
export const openscadVersion = '2026.11-RC1'
/** Where the site serves the build of `scripts/openscad`. */
export const openscadAssetPath = `/openscad/${openscadVersion}/`
/** Build plate of the Elegoo Centauri Carbon 2, in millimetres per axis. */
export const buildPlateMillimetres = 256
/** The font file the site serves to the templates that write text. */
export const templateFontFile = 'LiberationSans-Bold.ttf'
/** Triangles of the largest binary STL the library takes (5 Mio). */
export const maxStlTriangles = Math.floor((5 * 1024 * 1024 - 84) / 50)

const localizedSchema = z
  .object({ fr: z.string().trim().min(1), en: z.string().trim().min(1) })
  .strict()
export type Localized = z.infer<typeof localizedSchema>

/** A value on a grid of tenths: 2, 0.3, 12.5, never 0.25. */
const tenths = (value: number) => Math.round(value * 10)
const isTenth = (value: number) => Math.abs(value * 10 - tenths(value)) < 1e-9
/**
 * Whether `value` lies on the grid of `step` from `min`. The values are
 * compared in whole tenths, never by a float modulo: 0.3 / 0.1 is not 3.
 */
export const onStep = (value: number, min: number, step: number) =>
  isTenth(value) && (tenths(value) - tenths(min)) % tenths(step) === 0

/**
 * Names a template may declare: a variable of the `.scad`, in lower case.
 * `$fn`, `$fa`, `$fs` and every special variable start with `$`: never.
 */
const parameterNameSchema = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/)
const boundsSchema = z
  .object({ min: z.number().finite(), max: z.number().finite() })
  .strict()

export const templateNumberParameterSchema = z
  .object({
    name: parameterNameSchema,
    type: z.literal('number'),
    unit: z.enum(['mm', '°']),
    default: z.number().finite(),
    min: z.number().finite(),
    max: z.number().finite(),
    step: z.number().positive().finite().refine(isTenth),
    /** Bounds for the child's age, crossed only with its adult (D5A). */
    ageBounds: boundsSchema,
    ageBoundsNote: localizedSchema.optional(),
    label: localizedSchema,
    description: localizedSchema,
    learns: localizedSchema,
  })
  .strict()
  .superRefine((parameter, context) => {
    const { min, max, step, ageBounds } = parameter
    const issue = (message: string) =>
      context.addIssue({ code: 'custom', message })
    if (min >= max) issue('min must be below max')
    for (const [label, value] of [
      ['min', min],
      ['max', max],
      ['default', parameter.default],
      ['ageBounds.min', ageBounds.min],
      ['ageBounds.max', ageBounds.max],
    ] as const)
      if (!onStep(value, min, step)) issue(`${label} is off the step`)
    if (
      ageBounds.min < min ||
      ageBounds.max > max ||
      ageBounds.min > ageBounds.max
    )
      issue('ageBounds must lie within min and max')
    if (parameter.default < ageBounds.min || parameter.default > ageBounds.max)
      issue('default must lie within ageBounds')
    // The note tells the adult why the bound is there: only when it bites.
    const narrower = ageBounds.min > min || ageBounds.max < max
    if (narrower !== Boolean(parameter.ageBoundsNote))
      issue('ageBoundsNote goes with narrower ageBounds, and only then')
  })
export type TemplateNumberParameter = z.infer<
  typeof templateNumberParameterSchema
>

/**
 * Patterns a text parameter may take, closed: the sheet names one by its
 * text and the code holds the expression. Each keeps to ASCII letters,
 * digits and the hyphen, so that a text reaches OpenSCAD between quotes
 * with nothing to escape (`text-keychain`, A14 précisée).
 */
export const templateTextPatterns: Readonly<Record<string, RegExp>> =
  Object.fromEntries(
    [/^(?=.*[A-Za-z0-9])[A-Za-z0-9-]{1,4}$/].map((pattern) => [
      pattern.source,
      pattern,
    ]),
  )
const isTextPattern = (pattern: string) =>
  Object.hasOwn(templateTextPatterns, pattern)

/**
 * What any text reaching OpenSCAD is made of, whatever its pattern: the
 * characters of a class and a length, which the Worker checks again.
 */
export const openscadTextCharacters = 'A-Za-z0-9-'
export const maxOpenscadTextLength = 16
const openscadText = new RegExp(
  `^[${openscadTextCharacters}]{1,${maxOpenscadTextLength}}$`,
)

/**
 * A text the child types, such as the letters of a keychain. It never
 * leaves the browser: its template is `browserOnly` (A14 révisée).
 */
export const templateTextParameterSchema = z
  .object({
    name: parameterNameSchema,
    type: z.literal('string'),
    unit: z.null(),
    default: z.string(),
    minLength: z.number().int().min(1),
    maxLength: z.number().int().max(maxOpenscadTextLength),
    pattern: z.string().refine(isTextPattern),
    label: localizedSchema,
    description: localizedSchema,
    learns: localizedSchema,
  })
  .strict()
  .superRefine((parameter, context) => {
    if (parameter.minLength > parameter.maxLength)
      context.addIssue({ code: 'custom', message: 'minLength above maxLength' })
    if (!textAccepted(parameter, parameter.default))
      context.addIssue({ code: 'custom', message: 'default is refused' })
  })
export type TemplateTextParameter = z.infer<typeof templateTextParameterSchema>

/** Whether a text parameter takes `value`: its lengths and its pattern. */
function textAccepted(
  parameter: Pick<TemplateTextParameter, 'minLength' | 'maxLength' | 'pattern'>,
  value: unknown,
) {
  return (
    typeof value === 'string' &&
    value.length >= parameter.minLength &&
    value.length <= parameter.maxLength &&
    isTextPattern(parameter.pattern) &&
    templateTextPatterns[parameter.pattern]!.test(value) &&
    openscadText.test(value)
  )
}

export const templateParameterSchema = z.discriminatedUnion('type', [
  templateNumberParameterSchema,
  templateTextParameterSchema,
])
export type TemplateParameter = z.infer<typeof templateParameterSchema>

/** Whether a parameter is a text, which never leaves the browser. */
export const isTextParameter = (
  parameter: TemplateParameter,
): parameter is TemplateTextParameter => parameter.type === 'string'

/** The parameters set by a number, those the age bounds and rules read. */
export const numberParameters = (
  template: Pick<TemplateSource, 'parameters'>,
) =>
  template.parameters.filter(
    (parameter): parameter is TemplateNumberParameter =>
      !isTextParameter(parameter),
  )

/**
 * Rules between parameters, closed: the sheet names one by its text and
 * the code applies it. The rule of the phone stand: the lip rises at least
 * 2 mm above the front corner of the tilted phone (`phone-stand.scad`).
 */
export const templateRules = {
  'lip_height >= phone_thickness * cos(tilt_angle°) + 2 - 1e-9': {
    min: 'ceil(phone_thickness * cos(tilt_angle°) + 2)',
    names: ['lip_height', 'phone_thickness', 'tilt_angle'],
    target: 'lip_height',
    check(values: Readonly<Record<string, number>>) {
      const radians = (values.tilt_angle! * Math.PI) / 180
      const lowest = values.phone_thickness! * Math.cos(radians) + 2
      return {
        ok: values.lip_height! >= lowest - 1e-9,
        min: Math.ceil(lowest),
      }
    },
  },
} as const
type TemplateRule = keyof typeof templateRules
const isTemplateRule = (rule: string): rule is TemplateRule =>
  Object.hasOwn(templateRules, rule)

export const templateConstraintSchema = z
  .object({
    rule: z.string().refine(isTemplateRule),
    angleUnit: z.literal('deg'),
    min: z.string(),
    message: localizedSchema.refine(
      ({ fr, en }) => fr.includes('{min}') && en.includes('{min}'),
    ),
  })
  .strict()
  .refine(
    ({ rule, min }) => isTemplateRule(rule) && templateRules[rule].min === min,
    { message: 'min must be the one of the rule' },
  )

/** Where the common safety block shows, in this order (`design.md`). */
export const templateSafetyPlaces = [
  'beforeParameters',
  'beforeSlicerChecks',
  'beforeDownload',
] as const

export const templateSourceSchema = z
  .object({
    formatVersion: z.literal(1),
    slug: slugSchema,
    version: z.number().int().positive(),
    file: z.string(),
    openscad: z
      .object({
        version: z.literal(openscadVersion),
        build: z.literal('WebAssembly-web'),
        backend: z.literal('manifold'),
        // Never `-p` nor `-P`: they bring values back into the
        // Customizer's bounds without a word.
        parameterPassing: z.literal('-D'),
        /** The one font the site serves, written to `/fonts` (OFL 1.1). */
        font: z
          .object({
            family: z.literal('Liberation Sans'),
            style: z.literal('Bold'),
            file: z.literal(templateFontFile),
            license: z.literal('OFL-1.1'),
          })
          .strict()
          .optional(),
      })
      .strict(),
    /**
     * Rendered, checked and downloaded in the browser only: never sent to
     * the library, a project or « Ma réalisation » (A14 révisée).
     */
    browserOnly: z.literal(true).optional(),
    /** The neutral name of the downloaded file, `<slug>.stl` otherwise. */
    downloadName: z
      .string()
      .regex(/^[a-z0-9-]{1,40}\.stl$/)
      .optional(),
    /** What the child reads about its text before typing it. */
    privacy: z.array(localizedSchema).min(1).max(5).optional(),
    audience: z.object({ minAge: z.number().int().min(3).max(18) }).strict(),
    prerequisites: z
      .array(
        z
          .object({
            course: slugSchema,
            // The whole course, when no lesson is named.
            lesson: slugSchema.nullable(),
            title: localizedSchema,
          })
          .strict(),
      )
      .max(5),
    title: localizedSchema,
    summary: localizedSchema,
    learningGoal: localizedSchema,
    printOrientation: localizedSchema,
    parameters: z.array(templateParameterSchema).min(1).max(12),
    constraints: z.array(templateConstraintSchema).max(4).optional(),
    slicerChecks: z.array(localizedSchema).min(1).max(20),
    safety: z.array(localizedSchema).min(1).max(20),
    adultNotes: z.array(localizedSchema).max(10),
    displayOrder: z
      .object({
        safety: z.tuple([
          z.literal(templateSafetyPlaces[0]),
          z.literal(templateSafetyPlaces[1]),
          z.literal(templateSafetyPlaces[2]),
        ]),
        note: localizedSchema,
      })
      .strict(),
  })
  .strict()
  .superRefine((template, context) => {
    const issue = (message: string) =>
      context.addIssue({ code: 'custom', message })
    if (template.file !== `${template.slug}.scad`)
      issue('file must be <slug>.scad')
    // A text stays in the browser, its file has a neutral name, and the
    // child reads why before typing it.
    const texts = template.parameters.some(isTextParameter)
    if (texts && !template.browserOnly) issue('a text keeps to the browser')
    if (texts && !template.privacy) issue('a text needs its privacy notes')
    if (template.browserOnly && !template.downloadName)
      issue('a browser-only template names its file')
    const names = template.parameters.map(({ name }) => name)
    if (new Set(names).size !== names.length) issue('names must be unique')
    for (const { rule } of template.constraints ?? [])
      if (
        isTemplateRule(rule) &&
        !templateRules[rule].names.every((name) => names.includes(name))
      )
        issue('a rule names undeclared parameters')
    // The defaults render as they are, once every rule is known.
    const known = (template.constraints ?? []).every(({ rule }) =>
      isTemplateRule(rule),
    )
    if (known && templateIssues(template, defaultValues(template)).length)
      issue('the defaults break a rule')
  })
export type TemplateSource = z.infer<typeof templateSourceSchema>

/** The values of a template's parameters, by name. */
export type TemplateValues = Record<string, number | string>

export const defaultValues = (
  template: Pick<TemplateSource, 'parameters'>,
): TemplateValues =>
  Object.fromEntries(template.parameters.map((p) => [p.name, p.default]))

/**
 * Why a value is refused. Physical bounds, steps and rules are always
 * refused, never corrected; `AGE_BOUND` only until the adult confirms.
 */
export type TemplateIssue =
  | {
      name: string
      code: 'UNKNOWN' | 'NOT_A_NUMBER' | 'MISSING' | 'TEXT_REFUSED'
    }
  | { name: string; code: 'BELOW_MIN' | 'ABOVE_MAX'; limit: number }
  | { name: string; code: 'OFF_STEP'; step: number }
  | { name: string; code: 'AGE_BOUND'; limit: number }
  | {
      name: string
      code: 'RULE'
      min: number
      message: Localized
      /** Every parameter the rule reads, its target among them. */
      names: readonly string[]
    }

/**
 * Every issue of `values` against `template`, empty when they render.
 * Age bounds count unless `adultConfirmed`.
 */
export function templateIssues(
  template: Pick<TemplateSource, 'parameters' | 'constraints'>,
  values: Readonly<Record<string, unknown>>,
  { adultConfirmed = false }: { adultConfirmed?: boolean } = {},
): TemplateIssue[] {
  const issues: TemplateIssue[] = []
  const declared = new Set(template.parameters.map(({ name }) => name))
  for (const name of Object.keys(values))
    if (!declared.has(name)) issues.push({ name, code: 'UNKNOWN' })
  for (const parameter of template.parameters) {
    const { name } = parameter
    if (!Object.hasOwn(values, name)) {
      issues.push({ name, code: 'MISSING' })
      continue
    }
    const value = values[name]
    if (isTextParameter(parameter)) {
      if (!textAccepted(parameter, value))
        issues.push({ name, code: 'TEXT_REFUSED' })
      continue
    }
    const { min, max, step, ageBounds } = parameter
    if (typeof value !== 'number' || !Number.isFinite(value))
      issues.push({ name, code: 'NOT_A_NUMBER' })
    else if (value < min) issues.push({ name, code: 'BELOW_MIN', limit: min })
    else if (value > max) issues.push({ name, code: 'ABOVE_MAX', limit: max })
    else if (!onStep(value, min, step))
      issues.push({ name, code: 'OFF_STEP', step })
    else if (!adultConfirmed && value < ageBounds.min)
      issues.push({ name, code: 'AGE_BOUND', limit: ageBounds.min })
    else if (!adultConfirmed && value > ageBounds.max)
      issues.push({ name, code: 'AGE_BOUND', limit: ageBounds.max })
  }
  // A rule reads valid numbers only.
  if (issues.some(({ code }) => code !== 'AGE_BOUND')) return issues
  for (const constraint of template.constraints ?? []) {
    const rule = templateRules[constraint.rule as TemplateRule]
    const result = rule.check(values as Record<string, number>)
    if (!result.ok)
      issues.push({
        name: rule.target,
        code: 'RULE',
        min: result.min,
        message: constraint.message,
        names: rule.names,
      })
  }
  return issues
}

/**
 * The Zod schema of a template's values, as the site validates them
 * before any render: declared names only, numbers only, every issue of
 * `templateIssues` on its field.
 */
export const templateValuesSchema = (
  template: Pick<TemplateSource, 'parameters' | 'constraints'>,
  options: { adultConfirmed?: boolean } = {},
) =>
  z
    .record(z.string(), z.unknown())
    .superRefine((values, context) => {
      for (const issue of templateIssues(template, values, options))
        context.addIssue({
          code: 'custom',
          path: [issue.name],
          message: issue.code,
          params: issue,
        })
    })
    .transform((values) => values as TemplateValues)

/** Values beyond the age bounds, which the adult confirms. */
export const crossedAgeBounds = (
  template: Pick<TemplateSource, 'parameters'>,
  values: Readonly<TemplateValues>,
) =>
  numberParameters(template).filter(({ name, ageBounds }) => {
    const value = values[name] as number
    return value < ageBounds.min || value > ageBounds.max
  })

/**
 * The arguments that pass `values` to OpenSCAD: `-D name=value` for the
 * declared names only, numbers as numbers, a text between quotes (its
 * pattern leaves nothing to escape). Throws for values with an
 * issue other than the age bounds the caller confirmed: nothing renders
 * unchecked.
 */
export function openscadDefines(
  template: Pick<TemplateSource, 'parameters' | 'constraints'>,
  values: Readonly<Record<string, unknown>>,
): string[] {
  const parsed = templateValuesSchema(template, {
    adultConfirmed: true,
  }).safeParse(values)
  if (!parsed.success)
    throw new Error(
      `Invalid template values: ${parsed.error.issues[0]!.message}`,
    )
  return template.parameters.flatMap((parameter) => {
    const value = parsed.data[parameter.name]!
    return [
      '-D',
      isTextParameter(parameter)
        ? `${parameter.name}="${value as string}"`
        : `${parameter.name}=${tenths(value as number) / 10}`,
    ]
  })
}

/**
 * Address of a template's form on the site, with numbers to prefill: the
 * form shows them unchecked, and the child renders nothing before setting
 * them (`ai.stl` links there). A text never goes in an address.
 */
export function templatePath(
  slug: string,
  values?: Readonly<Record<string, number>>,
) {
  const query = new URLSearchParams(
    Object.entries(values ?? {})
      .filter(([, value]) => typeof value === 'number')
      .map(([name, value]) => [name, String(value)]),
  ).toString()
  return `/library/templates/${slug}${query ? `?${query}` : ''}`
}
