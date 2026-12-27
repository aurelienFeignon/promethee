import {
  circuitBuilds,
  circuitCells,
  circuitPartIdPattern,
  circuitPartKinds,
  circuitPinPattern,
  circuitPins,
  ledColors,
} from '@promethee/contracts'
import type {
  CircuitCheck,
  CircuitNetlistInput,
  CircuitPartKind,
} from '@promethee/contracts'

/**
 * The pure logic of « Vérifier mon schéma » (ADR 0006, T9), shared by the
 * page of the site and the screen of the Android app. No React: each
 * client keeps its own form and rendering. The diagram is checked by the
 * API only; the clients describe it.
 */

export type CircuitFormKind = Exclude<CircuitPartKind, 'supply'>
/** The kinds a child picks: a mains supply is never one of them. */
export const circuitFormKinds = circuitPartKinds.filter(
  (kind): kind is CircuitFormKind => kind !== 'supply',
)

/** The first letters of a part's name, by kind, as diagrams name them. */
const circuitPartPrefixes: Record<CircuitFormKind, string> = {
  battery: 'B',
  usb: 'USB',
  resistor: 'R',
  led: 'LED',
  button: 'BP',
  switch: 'S',
  buzzer: 'BZ',
  motor: 'M',
  microbit: 'MB',
  board: 'C',
  other: 'X',
}

export type CircuitFormCell = 'AA' | 'AAA' | 'other'
/** Cells the form offers: AA, AAA, or another one, which is refused. */
export const circuitFormCells = circuitCells.filter(
  (cell): cell is CircuitFormCell =>
    cell === 'AA' || cell === 'AAA' || cell === 'other',
)

export type CircuitFormBuild = Exclude<
  (typeof circuitBuilds)[number],
  'etched-pcb' | 'milled-pcb'
>
/** How the form offers to build it: etching and milling are never offered. */
export const circuitFormBuilds = circuitBuilds.filter(
  (build): build is CircuitFormBuild =>
    build !== 'etched-pcb' && build !== 'milled-pcb',
)

/** A part of the form, every field as typed. */
export interface CircuitPartRow {
  id: string
  kind: CircuitFormKind
  cell: CircuitFormCell
  count: string
  ohms: string
  color: (typeof ledColors)[number]
  pins: string
  label: string
  itemId: string
}
/** A connection of the form, two pins as `part.pin`, or empty. */
export interface CircuitLinkRow {
  from: string
  to: string
}
export interface CircuitFormValues {
  parts: CircuitPartRow[]
  links: CircuitLinkRow[]
  build: '' | CircuitFormBuild
  note: string
}

/** The declared pins of a board, from the text the child wrote. */
const declared = (text: string) =>
  text
    .split(',')
    .map((pin) => pin.trim())
    .filter(Boolean)

/** The pins of a row, as the connections name them. */
function pinsOfRow(row: CircuitPartRow): readonly string[] {
  return row.kind === 'board' || row.kind === 'other'
    ? declared(row.pins)
    : circuitPins[row.kind]
}

/** A number written with a dot or a comma; NaN when it is none. */
const numberOf = (text: string) =>
  text.trim() === '' ? NaN : Number(text.trim().replace(',', '.'))

/**
 * The diagram the API reads: each row as a part, and the connections
 * joined into nets, two connections sharing a pin making one point.
 */
export function netlistOf(values: CircuitFormValues): CircuitNetlistInput {
  const parts = values.parts.map((row) => {
    const common = {
      id: row.id.trim(),
      ...(row.label.trim() && { label: row.label.trim() }),
      ...(row.itemId && { itemId: row.itemId }),
    }
    switch (row.kind) {
      case 'battery':
        return {
          ...common,
          kind: row.kind,
          cell: row.cell,
          count: numberOf(row.count),
        }
      case 'resistor':
        return { ...common, kind: row.kind, ohms: numberOf(row.ohms) }
      case 'led':
        return { ...common, kind: row.kind, color: row.color }
      case 'board':
      case 'other':
        return { ...common, kind: row.kind, pins: declared(row.pins) }
      default:
        return { ...common, kind: row.kind }
    }
  })
  // The connections joined: each pin belongs to one point.
  const root = new Map<string, string>()
  const find = (pin: string): string => {
    const parent = root.get(pin) ?? pin
    if (parent === pin) return pin
    const top = find(parent)
    root.set(pin, top)
    return top
  }
  const known = new Set(
    values.parts.flatMap((row) =>
      pinsOfRow(row).map((pin) => `${row.id.trim()}.${pin}`),
    ),
  )
  for (const { from, to } of values.links)
    if (known.has(from) && known.has(to) && from !== to)
      root.set(find(from), find(to))
  const nets = new Map<string, string[]>()
  for (const pin of known)
    nets.set(find(pin), [...(nets.get(find(pin)) ?? []), pin])
  return {
    parts,
    nets: [...nets.values()]
      .filter((pins) => pins.length > 1)
      .map((pins) => ({ pins })),
    ...(values.build && { build: values.build }),
    ...(values.note.trim() && { note: values.note.trim() }),
  }
}

/** A new part of `kind`, named by the first number its prefix leaves free. */
export function newCircuitPart(
  kind: CircuitFormKind,
  taken: readonly CircuitPartRow[],
): CircuitPartRow {
  let number = 1
  while (taken.some(({ id }) => id === `${circuitPartPrefixes[kind]}${number}`))
    number++
  return {
    id: `${circuitPartPrefixes[kind]}${number}`,
    kind,
    cell: 'AA',
    count: '2',
    ohms: '330',
    color: 'red',
    pins: '',
    label: '',
    itemId: '',
  }
}

/** The pins a connection may join, `part.pin`, those the API can read. */
export const circuitPinChoices = (rows: readonly CircuitPartRow[]) =>
  rows.flatMap((row) =>
    pinsOfRow(row)
      .filter((pin) => circuitPinPattern.test(pin))
      .map((pin) => ({
        value: `${row.id.trim()}.${pin}`,
        part: row.id.trim(),
        pin,
      })),
  )

/** The message key of a part name the schema refused. */
export type CircuitPartIdError = 'circuitPartIdTaken' | 'circuitPartIdInvalid'

/**
 * The message key of each part name the schema refused, by row: a name
 * already taken, or one that is not a name.
 */
export function circuitPartIdErrors(
  values: CircuitFormValues,
  issues: readonly { path: readonly PropertyKey[] }[],
) {
  const errors = new Map<number, CircuitPartIdError>()
  for (const { path } of issues) {
    const [list, index, field] = path
    if (list === 'parts' && typeof index === 'number' && field === 'id')
      errors.set(
        index,
        circuitPartIdPattern.test(values.parts[index]!.id.trim())
          ? 'circuitPartIdTaken'
          : 'circuitPartIdInvalid',
      )
  }
  return errors
}

/** The values of the message of an issue (`circuitIssue_*`). */
export const circuitIssueValues = (
  issue: CircuitCheck['issues'][number],
  limit: number,
) => ({
  parts: issue.parts.join(', '),
  count: issue.parts.length,
  pin: issue.pin ?? '',
  milliamps: issue.milliamps ?? 0,
  volts: issue.volts ?? 0,
  limit,
})

/** The issues of a check, problems apart from warnings, in their order. */
export const circuitIssueGroups = (check: CircuitCheck) => ({
  problems: check.issues.filter(({ severity }) => severity === 'problem'),
  warnings: check.issues.filter(({ severity }) => severity === 'warning'),
})

/** The sources of a refusal for several sources, when the API names them. */
export const circuitRefusedSources = (check: CircuitCheck) =>
  check.refusals.flatMap(({ code, part }) =>
    code === 'several-sources' && part ? [part] : [],
  )

/** A line of « il manque » the child must look at: short or not found. */
export const circuitMaterialWarns = (
  status: CircuitCheck['materials'][number]['status'],
) => status === 'short' || status === 'not-found'
