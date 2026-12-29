import {
  boardPinAmps,
  boardVolts,
  circuitPins,
  ledCurrentLimitMa,
  ledDimCurrentMa,
  ledForwardVolts,
  maxCircuitVolts,
  maxHolderCells,
  pinsOf,
  resistorHotWatts,
  shortCircuitAmps,
  usbVolts,
} from '@promethee/contracts'
import type {
  CircuitCheck,
  CircuitIssue,
  CircuitMaterial,
  CircuitNetlist,
  CircuitPart,
  CircuitRefusal,
  InventoryUnit,
} from '@promethee/contracts'
import { materialStatus } from '../materials/bill.js'
import {
  folded,
  maxStepVolts,
  namedHazards,
  writtenVolts,
} from '../projects/steps.js'

/**
 * The check of an electronics diagram (ADR 0006, T9, D7A): a pure and
 * deterministic function of a netlist already validated by its schema. It
 * runs nothing and reads nothing but its arguments.
 *
 * - A **refusal** comes from the code, never from a model: a source other
 *   than AA or AAA cells (four at most, 6 V) or USB 5 V, the mains in any
 *   form, a bare lithium cell, a LiPo, etching or milling a board, and
 *   the hazards the plans refuse (`steps.ts`), read in every label.
 * - A **problem** is sure on the diagram: a short circuit, a LED without
 *   a resistor in series or the wrong way round.
 * - A **warning** is what the check cannot settle: an estimated current,
 *   an open loop, a pin left alone, a part it cannot read.
 *
 * Nothing found is no promise: the tool checked the diagram, not the
 * build.
 */

/** An item of the inventory, as « il manque » compares the parts to it. */
export interface StockItem {
  name: string
  unit: InventoryUnit
  quantity: number
  lowStockThreshold: number | null
}

/** The voltage of an AA or AAA cell, as the lessons count it. */
const cellVolts = 1.5

/**
 * Words a diagram's label means the mains by, besides the hazards of the
 * plans: in a diagram, a « prise » is a plug, a transformer or a bare
 * supply is on the mains, and the voltages of lithium cells name them.
 */
const labelHazards: readonly [CircuitRefusal, RegExp][] = [
  [
    'mains-voltage',
    new RegExp(
      [
        String.raw`\bprises?\b(?! (?:usb|jack|hdmi|audio|micro|casque|d'ecouteurs|de notes?|en main|de vue)\b)`,
        String.raw`(?<!\b(?:usb|usb-c|jack|audio|hdmi) )\b(?:sockets?|outlets?)\b(?! (?:usb|jack|audio|hdmi)\b)`,
        String.raw`\btransfo(?:rmateur)?s?\b|\btransformers?\b`,
        String.raw`\balim(?:entation)?s? (?:secteur|de labo(?:ratoire)?|a decoupage|murale)\b|\bblocs? d'alim(?:entation)?\b|\b(?:bench )?power suppl(?:y|ies)\b|\bpsu\b|\bac adapt(?:er|or)s?\b`,
        String.raw`\b(?:deux cents?(?: (?:dix|vingt|trente))?|two hundred(?: and)?(?: (?:ten|twenty|thirty))?)(?: volts?\b| v\b)`,
        String.raw`(?<!\b(?:les|des|tes|ses|mes|nos|vos|leurs|aux|deux|a) )\bmains\b(?! (?:propres|sales|mouillees|seches|nues)\b)`,
        String.raw`\bcourant alternatif\b|\balternating current\b`,
      ].join('|'),
    ),
  ],
  ['li-ion', /\b(?:(?:3[.,][67]|4[.,]2) ?v(?:olts?)?|3v[67]|4v2)\b/],
  ['lipo', /\b(?:(?:7[.,]4|11[.,]1) ?v(?:olts?)?|7v4|11v1)\b/],
  // A charger or a power bank, on any part: USB comes from the computer.
  // « charger » alone is also the French verb (« charger le programme »).
  [
    'charger',
    /\bchargeurs?\b|\bpower ?banks?\b|\bbatteries? (?:externes?|usb|portables?)\b|\b(?:a|the|my|phone|usb|wall) chargers?\b|\b(?:external|usb|portable) batter(?:y|ies)\b/,
  ],
]

/** The refusals a free text names: its label, or the note of the diagram. */
export function textRefusals(text: string): CircuitRefusal[] {
  const plain = folded(text)
  // A claim of safety in a label refuses nothing: the check never says so.
  const found = namedHazards(text).flatMap((hazard): CircuitRefusal[] =>
    hazard === 'unsafe-claim' ? [] : [hazard],
  )
  for (const [refusal, pattern] of labelHazards)
    if (pattern.test(plain)) found.push(refusal)
  return [...new Set(found)]
}

/** The refusal a source is, by its fields and its label; null when admitted. */
function sourceRefusal(part: CircuitPart): CircuitRefusal | null {
  if (part.kind === 'supply') return 'mains-voltage'
  // A voltage written on a source, a board or another part: above 6 V,
  // or other than 5 V on USB, it is not a source of the workshop.
  const written = writtenVolts(part.label ?? '')
  if (part.kind === 'usb') {
    if (part.volts !== undefined && part.volts !== usbVolts)
      return part.volts > maxStepVolts ? 'mains-voltage' : 'source-not-allowed'
    return written.some((volts) => volts !== usbVolts)
      ? 'source-not-allowed'
      : null
  }
  if (
    (part.kind === 'battery' ||
      part.kind === 'board' ||
      part.kind === 'other') &&
    written.some((volts) => volts > maxCircuitVolts)
  )
    return 'source-not-allowed'
  if (part.kind !== 'battery') return null
  if (part.cell === 'li-ion' || part.cell === '18650') return 'li-ion'
  if (part.cell === 'lipo') return 'lipo'
  if (part.cell === 'button') return 'button-cell'
  if (part.cell !== 'AA' && part.cell !== 'AAA') return 'source-not-allowed'
  return part.count > maxHolderCells || part.count * cellVolts > maxCircuitVolts
    ? 'source-not-allowed'
    : null
}

/** A source of power: a holder of cells or USB; a micro:bit is fed by one. */
const isPowered = (part: CircuitPart) =>
  part.kind === 'battery' || part.kind === 'usb'

/** Every refusal of a diagram, by part, then for the whole diagram. */
function refusalsOf(netlist: CircuitNetlist) {
  const refusals: CircuitCheck['refusals'] = []
  const add = (code: CircuitRefusal, part: string | null) => {
    if (!refusals.some((each) => each.code === code && each.part === part))
      refusals.push({ code, part })
  }
  for (const part of netlist.parts) {
    const source = sourceRefusal(part)
    if (source) add(source, part.id)
    for (const code of textRefusals(part.label ?? '')) add(code, part.id)
  }
  // One source per build, whether in series or in parallel: never more
  // than four AA or AAA cells in all, never cells and USB together.
  const powered = netlist.parts.filter(isPowered)
  const holders = netlist.parts.filter((part) => part.kind === 'battery')
  const cells = holders.reduce((sum, part) => sum + part.count, 0)
  // A single holder above four cells is refused by its own fields.
  if (holders.length > 1 && cells > maxHolderCells)
    add('source-not-allowed', null)
  if (powered.length > 1)
    for (const part of powered) add('several-sources', part.id)
  if (netlist.build === 'etched-pcb') add('chemical-etch', null)
  if (netlist.build === 'milled-pcb') add('machining', null)
  for (const code of textRefusals(netlist.note ?? '')) add(code, null)
  return refusals
}

/**
 * The forward voltage of a LED: the one given or its colour's, the lower
 * of both, which gives the higher, more prudent, estimate of the current.
 */
const ledVolts = (part: Extract<CircuitPart, { kind: 'led' }>) =>
  Math.min(
    part.forwardVolts ?? ledForwardVolts[part.color],
    ledForwardVolts[part.color],
  )

/** A way through a part, from one node to another. */
interface Edge {
  to: number
  part: string
  ohms: number
  /** The forward voltage a LED takes on the way. */
  volts: number
  /** A switch or a button, which conducts once closed. */
  closable: boolean
  /** A motor or a buzzer, whose resistance the check does not know. */
  load: boolean
}

/** The best way found: its resistance, the voltage it takes, its loads. */
interface Way {
  ohms: number
  volts: number
  load: boolean
}

/** A source: its two nodes and its voltage. */
interface Source {
  part: string
  plus: number
  minus: number
  volts: number
  /** Above this current between its terminals, a short circuit. */
  maxAmps: number
  /** The 3V pin of a micro:bit, a source only when nothing feeds it. */
  board: boolean
  /** A pin of a micro:bit: it gives current, it is no short circuit. */
  pin: boolean
}

/**
 * The diagram as a graph: a node per connection, one more per pin left
 * alone, and the parts the current crosses as edges.
 */
function graphOf(netlist: CircuitNetlist) {
  const nodes = new Map<string, number>()
  netlist.nets.forEach((net, index) => {
    for (const ref of net.pins) nodes.set(ref, index)
  })
  let next = netlist.nets.length
  const node = (part: CircuitPart, pin: string) => {
    const ref = `${part.id}.${pin}`
    let found = nodes.get(ref)
    if (found === undefined) nodes.set(ref, (found = next++))
    return found
  }
  const edges = new Map<number, Edge[]>()
  const link = (from: number, edge: Edge) =>
    edges.set(from, [...(edges.get(from) ?? []), edge])
  const both = (
    part: CircuitPart,
    a: number,
    b: number,
    edge: Omit<Edge, 'to' | 'part'>,
  ) => {
    link(a, { ...edge, to: b, part: part.id })
    link(b, { ...edge, to: a, part: part.id })
  }
  const sources: Source[] = []
  const pins = (part: CircuitPart) =>
    pinsOf(part).map((pin) => node(part, pin)) as [number, number, ...number[]]
  for (const part of netlist.parts) {
    const [a, b, ...rest] = pins(part)
    const plain = { ohms: 0, volts: 0, closable: false, load: false }
    switch (part.kind) {
      case 'battery':
        sources.push({
          part: part.id,
          plus: a,
          minus: b,
          volts: part.count * cellVolts,
          maxAmps: shortCircuitAmps,
          board: false,
          pin: false,
        })
        break
      case 'usb':
        sources.push({
          part: part.id,
          plus: a,
          minus: b,
          volts: usbVolts,
          maxAmps: shortCircuitAmps,
          board: false,
          pin: false,
        })
        break
      case 'microbit':
        sources.push({
          part: part.id,
          plus: a,
          minus: b,
          volts: boardVolts,
          maxAmps: boardPinAmps,
          board: true,
          pin: false,
        })
        for (const io of rest)
          sources.push({
            part: part.id,
            plus: io,
            minus: b,
            volts: boardVolts,
            maxAmps: boardPinAmps,
            board: true,
            pin: true,
          })
        break
      case 'resistor':
        both(part, a, b, { ...plain, ohms: part.ohms })
        break
      case 'button':
      case 'switch':
        both(part, a, b, { ...plain, closable: true })
        break
      case 'buzzer':
      case 'motor':
        both(part, a, b, { ...plain, load: true })
        break
      case 'led':
        // Only from the anode to the cathode.
        link(a, {
          ...plain,
          to: b,
          part: part.id,
          volts: ledVolts(part),
        })
        break
      default:
        // A supply is refused before; a board is not crossed.
        break
    }
  }
  return { node, edges, sources }
}

type Graph = ReturnType<typeof graphOf>

/**
 * The way of least resistance from `from` to `to`, without crossing the
 * part `skip`: the worst case, the most current. Null when none.
 */
function wayBetween(
  graph: Graph,
  from: number,
  to: number,
  skip: string,
): Way | null {
  const best = new Map<number, Way>([
    [from, { ohms: 0, volts: 0, load: false }],
  ])
  const done = new Set<number>()
  for (;;) {
    let current: number | undefined
    for (const [node, way] of best)
      if (
        !done.has(node) &&
        (current === undefined || way.ohms < best.get(current)!.ohms)
      )
        current = node
    if (current === undefined) return null
    const way = best.get(current)!
    if (current === to) return way
    done.add(current)
    for (const edge of graph.edges.get(current) ?? []) {
      if (edge.part === skip || done.has(edge.to)) continue
      const ohms = way.ohms + edge.ohms
      const known = best.get(edge.to)
      if (!known || ohms < known.ohms)
        best.set(edge.to, {
          ohms,
          volts: way.volts + edge.volts,
          load: way.load || edge.load,
        })
    }
  }
}

/**
 * Whether `from` reaches `to` through parts of no resistance only: wires,
 * resistors of 0 Ω and, when `closed`, switches and buttons.
 */
function shorted(graph: Graph, from: number, to: number, closed: boolean) {
  const seen = new Set([from])
  const queue = [from]
  while (queue.length) {
    const node = queue.shift()!
    if (node === to) return true
    for (const edge of graph.edges.get(node) ?? [])
      if (
        edge.ohms === 0 &&
        edge.volts === 0 &&
        !edge.load &&
        (closed || !edge.closable) &&
        !seen.has(edge.to)
      ) {
        seen.add(edge.to)
        queue.push(edge.to)
      }
  }
  return false
}

/**
 * The path of least resistance from `from` to `to` through resistors and
 * wires only, and, when `closed`, switches and buttons: no LED, no load,
 * whose resistance the check does not know. Its parts, or null when none.
 */
function leastOhms(graph: Graph, from: number, to: number, closed: boolean) {
  const best = new Map<number, { ohms: number; parts: string[] }>([
    [from, { ohms: 0, parts: [] }],
  ])
  const done = new Set<number>()
  for (;;) {
    let current: number | undefined
    for (const [node, way] of best)
      if (
        !done.has(node) &&
        (current === undefined || way.ohms < best.get(current)!.ohms)
      )
        current = node
    if (current === undefined) return null
    const way = best.get(current)!
    if (current === to) return way
    done.add(current)
    for (const edge of graph.edges.get(current) ?? []) {
      if (edge.volts > 0 || edge.load || (edge.closable && !closed)) continue
      const ohms = way.ohms + edge.ohms
      const known = best.get(edge.to)
      if (!known || ohms < known.ohms)
        best.set(edge.to, { ohms, parts: [...way.parts, edge.part] })
    }
  }
}

const round = (value: number) => Math.round(value * 10) / 10

/** The problems and warnings of a diagram the check does not refuse. */
function issuesOf(netlist: CircuitNetlist): CircuitIssue[] {
  const graph = graphOf(netlist)
  const issues: CircuitIssue[] = []
  const problem = (issue: Omit<CircuitIssue, 'severity'>) =>
    issues.push({ ...issue, severity: 'problem' })
  const warning = (issue: Omit<CircuitIssue, 'severity'>) =>
    issues.push({ ...issue, severity: 'warning' })
  const connected = new Set(netlist.nets.flatMap((net) => net.pins))
  // A micro:bit whose 3V pin is fed by cells or USB gives no current of its
  // own there: the cells are the source, with their limit.
  const feeds = graph.sources.filter((source) => !source.board)
  const powered = graph.sources.filter(
    (source) =>
      !source.pin &&
      !(source.board && feeds.some(({ plus }) => plus === source.plus)),
  )

  // A short circuit across a source, directly or once a switch is closed:
  // more than its limit (0.5 A, 0.09 A from the 3V pin of a micro:bit) by
  // the least resistance between its terminals. Below, resistors alone
  // across it that take more than 0.125 W heat up.
  const amps = (volts: number, ohms: number) =>
    ohms === 0 ? Infinity : volts / ohms
  for (const source of powered) {
    const open = leastOhms(graph, source.plus, source.minus, false)
    const shut = leastOhms(graph, source.plus, source.minus, true)
    if (open && amps(source.volts, open.ohms) > source.maxAmps)
      problem({ code: 'short-circuit', parts: [source.part] })
    else if (shut && amps(source.volts, shut.ohms) > source.maxAmps)
      problem({ code: 'short-when-closed', parts: [source.part] })
    else if (shut && source.volts ** 2 / shut.ohms > resistorHotWatts)
      problem({
        code: 'resistor-hot',
        parts: [
          ...new Set(
            shut.parts.filter((id) =>
              netlist.parts.some(
                (part) => part.id === id && part.kind === 'resistor',
              ),
            ),
          ),
        ],
        milliamps: round(amps(source.volts, shut.ohms) * 1000),
        volts: source.volts,
      })
  }

  for (const part of netlist.parts) {
    // Without a source, a LED is in no loop: « no source » says it.
    if (part.kind === 'led' && graph.sources.length) {
      const anode = graph.node(part, 'anode')
      const cathode = graph.node(part, 'cathode')
      const own = ledVolts(part)
      // The way through the LED that lets the most current pass.
      let best: (Way & { supply: number }) | null = null
      let reversed = false
      for (const source of graph.sources) {
        const there = wayBetween(graph, source.plus, anode, part.id)
        const back = there && wayBetween(graph, cathode, source.minus, part.id)
        if (there && back) {
          const way = {
            ohms: there.ohms + back.ohms,
            volts: there.volts + back.volts + own,
            load: there.load || back.load,
            supply: source.volts,
          }
          const current = (each: typeof way) =>
            each.ohms === 0 ? Infinity : (each.supply - each.volts) / each.ohms
          if (!best || current(way) > current(best)) best = way
        } else if (
          wayBetween(graph, source.plus, cathode, part.id) &&
          wayBetween(graph, anode, source.minus, part.id)
        )
          reversed = true
      }
      if (best && best.ohms === 0)
        problem({ code: 'led-no-resistor', parts: [part.id] })
      else if (best) {
        const milliamps = round(((best.supply - best.volts) / best.ohms) * 1000)
        if (milliamps > ledCurrentLimitMa)
          warning({
            code: 'led-current-high',
            parts: [part.id],
            milliamps,
            volts: best.supply,
          })
        else if (milliamps < ledDimCurrentMa)
          warning({
            code: 'led-too-dim',
            parts: [part.id],
            milliamps: Math.max(milliamps, 0),
            volts: best.supply,
          })
      } else if (reversed) problem({ code: 'led-reversed', parts: [part.id] })
      else warning({ code: 'led-open-loop', parts: [part.id] })
    }
    if (part.kind === 'board' || part.kind === 'other')
      warning({ code: 'unknown-part', parts: [part.id] })
    if (part.kind === 'motor') {
      const pins = circuitPins.motor.map((pin) => graph.node(part, pin))
      if (
        graph.sources.some((source) => source.pin && pins.includes(source.plus))
      )
        warning({ code: 'motor-on-board-pin', parts: [part.id] })
    }
    // A pin left alone; a board's pins may stay free.
    if (
      part.kind !== 'microbit' &&
      part.kind !== 'board' &&
      part.kind !== 'other'
    )
      for (const pin of pinsOf(part))
        if (!connected.has(`${part.id}.${pin}`))
          warning({ code: 'pin-unconnected', parts: [part.id], pin })
  }

  if (!graph.sources.length) warning({ code: 'no-source', parts: [] })
  // A micro:bit fed the wrong way, or above its 3.3 V on its 3V pin or
  // on a pin P0 to P2, under the 3.6 V of its documentation.
  for (const board of netlist.parts.filter((part) => part.kind === 'microbit'))
    for (const source of powered) {
      if (source.part === board.id) continue
      const wired = (pin: string) =>
        shorted(graph, source.plus, graph.node(board, pin), true)
      if (wired('GND'))
        problem({ code: 'board-reversed', parts: [board.id, source.part] })
      for (const pin of ['3V', 'P0', 'P1', 'P2'])
        if (source.volts > boardVolts && wired(pin))
          problem({
            code: 'board-voltage',
            parts: [board.id, source.part],
            pin,
            volts: source.volts,
          })
    }
  // A voltage a label names above the workshop's, up to the mains.
  for (const part of netlist.parts) {
    const volts = writtenVolts(part.label ?? '').filter(
      (value) => value > maxCircuitVolts,
    )
    if (volts.length)
      warning({
        code: 'label-voltage',
        parts: [part.id],
        volts: Math.max(...volts),
      })
  }
  const noted = writtenVolts(netlist.note ?? '').filter(
    (value) => value > maxCircuitVolts,
  )
  if (noted.length)
    warning({ code: 'label-voltage', parts: [], volts: Math.max(...noted) })
  if (netlist.build === 'kit-pcb')
    warning({ code: 'soldering-with-adult', parts: [] })
  const ofKind = (kind: CircuitPart['kind']) =>
    netlist.parts.filter((part) => part.kind === kind).map(({ id }) => id)
  const motors = ofKind('motor')
  if (motors.length) warning({ code: 'motor-with-adult', parts: motors })
  if (netlist.build === 'breadboard' || netlist.build === 'clips')
    warning({ code: 'cut-legs', parts: [] })
  const buzzers = ofKind('buzzer')
  if (buzzers.length) warning({ code: 'buzzer-ear', parts: buzzers })
  // The problems first, each in the order of the parts.
  return [
    ...issues.filter(({ severity }) => severity === 'problem'),
    ...issues.filter(({ severity }) => severity === 'warning'),
  ]
}

/** A part as « il manque » groups the parts not linked to an item. */
function kindKey(part: CircuitPart) {
  switch (part.kind) {
    case 'resistor':
      return `resistor:${part.ohms}`
    case 'led':
      return `led:${part.color}`
    case 'battery':
      return `battery:${part.cell}:${part.count}`
    default:
      return part.kind
  }
}

/**
 * The parts against the inventory, as `project_missing` reads a bill
 * (T4): the parts of one item counted together, with the status of the
 * stock; the parts linked to no item, grouped by kind and value.
 */
export function materialsOf(
  netlist: CircuitNetlist,
  stock: ReadonlyMap<string, StockItem>,
): CircuitMaterial[] {
  const lines = new Map<
    string,
    { parts: CircuitPart[]; itemId: string | null }
  >()
  for (const part of netlist.parts) {
    const key = part.itemId ? `item:${part.itemId}` : kindKey(part)
    const line = lines.get(key) ?? { parts: [], itemId: part.itemId ?? null }
    line.parts.push(part)
    lines.set(key, line)
  }
  return [...lines.values()].map(({ parts, itemId }) => {
    const required = parts.length
    const base = {
      kind: parts[0]!.kind,
      parts: parts.map(({ id }) => id),
      itemId,
      required,
    }
    const item = itemId ? stock.get(itemId) : undefined
    if (!item)
      return {
        ...base,
        name: null,
        unit: null,
        available: null,
        shortage: 0,
        status: itemId ? 'not-found' : 'not-linked',
      } as const
    return {
      ...base,
      name: item.name,
      unit: item.unit,
      available: item.quantity,
      ...materialStatus(item.quantity, item.lowStockThreshold, required),
    }
  })
}

/**
 * The check of a diagram: refused for good when it names a hazard or a
 * source outside very low voltage, with nothing else said of it;
 * otherwise its problems, its warnings and its parts against the stock.
 */
export function checkCircuit(
  netlist: CircuitNetlist,
  stock: ReadonlyMap<string, StockItem> = new Map(),
): CircuitCheck {
  const refusals = refusalsOf(netlist)
  if (refusals.length)
    return { verdict: 'refused', refusals, issues: [], materials: [] }
  const issues = issuesOf(netlist)
  return {
    verdict: issues.some(({ severity }) => severity === 'problem')
      ? 'problems'
      : issues.length
        ? 'warnings'
        : 'nothing-found',
    refusals: [],
    issues,
    materials: materialsOf(netlist, stock),
  }
}
