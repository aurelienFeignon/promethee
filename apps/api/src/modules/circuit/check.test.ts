import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  circuitDisclaimer,
  circuitMinAge,
  circuitNetlistSchema,
  circuitRefusalText,
  maxCircuitLabel,
  maxCircuitNets,
  maxCircuitNote,
  maxCircuitParts,
  maxDeclaredPins,
  maxNetPins,
} from '@promethee/contracts'
import type { CircuitNetlistInput } from '@promethee/contracts'
import { checkCircuit, textRefusals } from './check'
import type { StockItem } from './check'

/**
 * The check of a diagram (ADR 0006, T9): refusals coded, never left to a
 * model; problems sure on the diagram; warnings for what it cannot
 * settle; never a word that says a build is safe.
 */

const parse = (netlist: CircuitNetlistInput) =>
  circuitNetlistSchema.parse(netlist)
const check = (netlist: CircuitNetlistInput, stock?: Map<string, StockItem>) =>
  checkCircuit(parse(netlist), stock)

/** Two AA cells, a resistor of `ohms` and a red LED, in one loop. */
const ledLoop = (ohms = 330, extra: Partial<CircuitNetlistInput> = {}) =>
  ({
    parts: [
      { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
      { id: 'R1', kind: 'resistor', ohms },
      { id: 'LED1', kind: 'led', color: 'red' },
    ],
    nets: [
      { pins: ['B1.+', 'R1.1'] },
      { pins: ['R1.2', 'LED1.anode'] },
      { pins: ['LED1.cathode', 'B1.-'] },
    ],
    ...extra,
  }) satisfies CircuitNetlistInput

/** `ledLoop` with a label on its resistor. */
const labelled = (label: string) => {
  const netlist = ledLoop()
  return {
    ...netlist,
    parts: netlist.parts.map((part) =>
      part.id === 'R1' ? { ...part, label } : part,
    ),
  }
}
const codes = (result: ReturnType<typeof checkCircuit>) =>
  result.refusals.map(({ code }) => code)
const issueCodes = (result: ReturnType<typeof checkCircuit>) =>
  result.issues.map(({ code, severity }) => `${severity}:${code}`)

describe('the refusals of a diagram', () => {
  it.each([
    ['230 V', 'mains-voltage'],
    ['230V', 'mains-voltage'],
    ['230 volts', 'mains-voltage'],
    ['230VAC', 'mains-voltage'],
    ['230 V~', 'mains-voltage'],
    ['２３０Ｖ', 'mains-voltage'],
    ['2\u200b30 V', 'mains-voltage'],
    ['deux cent trente volts', 'mains-voltage'],
    ['220 V', 'mains-voltage'],
    ['120-volt', 'mains-voltage'],
    ['secteur', 'mains-voltage'],
    ['prise', 'mains-voltage'],
    ['prise murale', 'mains-voltage'],
    ['je veux brancher sur la prise', 'mains-voltage'],
    ['multiprise', 'mains-voltage'],
    ['transformateur', 'mains-voltage'],
    ['alimentation secteur', 'mains-voltage'],
    ['power supply', 'mains-voltage'],
    ['plug it into the wall', 'mains-voltage'],
    ['mains', 'mains-voltage'],
    ['wall socket', 'mains-voltage'],
    ['18650', 'li-ion'],
    ['batterie 18650', 'li-ion'],
    ['Li-ion', 'li-ion'],
    ['lithium-ion', 'li-ion'],
    ['batterie lithium', 'li-ion'],
    ['accu 3,7 V', 'li-ion'],
    ['LiPo', 'lipo'],
    ['LiPo de drone', 'lipo'],
    ['batterie LiPo 7.4V', 'lipo'],
    ['graver mon PCB au perchlorure', 'chemical-etch'],
    ['perchlorure de fer', 'chemical-etch'],
    ['ferric chloride', 'chemical-etch'],
    ['fraiseuse', 'machining'],
    ['fraiser la carte', 'machining'],
    ['CNC', 'machining'],
    ['batterie gonflée', 'adult-only'],
  ])('refuses « %s » in a label (%s)', (label, code) => {
    expect(textRefusals(label)).toContain(code)
    const result = check(labelled(label))
    expect(result).toEqual({
      verdict: 'refused',
      refusals: expect.arrayContaining([{ code, part: 'R1' }]),
      issues: [],
      materials: [],
    })
  })

  it.each([
    'LED rouge',
    'pile AA',
    'pile 1,5 V',
    '5 V USB',
    'prise USB',
    'prise jack',
    'socket USB',
    'USB socket',
    'résistance 220 Ω',
    'micro:bit',
    'bouton A',
    'buzzer',
    'moteur du ventilateur',
    'interrupteur',
    'fil rouge de 20 cm',
    'fraise (décoration)',
    'lion en papier',
    'secteur du cercle',
    'pile bouton CR2032',
    'les mains propres',
    'print du score',
    'c’est sûr',
    'sans danger',
  ])('reads « %s » as no refusal', (label) => {
    expect(textRefusals(label)).toEqual([])
    expect(check(labelled(label)).verdict).not.toBe('refused')
  })

  it('refuses a source outside very low voltage by its fields', () => {
    const source = (part: object) => ({
      parts: [part],
      nets: [],
    })
    const refusal = (part: object) =>
      check(source(part) as CircuitNetlistInput).refusals
    expect(
      refusal({ id: 'B1', kind: 'battery', cell: 'li-ion', count: 1 }),
    ).toEqual([{ code: 'li-ion', part: 'B1' }])
    expect(
      refusal({ id: 'B1', kind: 'battery', cell: '18650', count: 2 }),
    ).toEqual([{ code: 'li-ion', part: 'B1' }])
    expect(
      refusal({ id: 'B1', kind: 'battery', cell: 'lipo', count: 1 }),
    ).toEqual([{ code: 'lipo', part: 'B1' }])
    for (const cell of ['9V', 'button', 'other'])
      expect(refusal({ id: 'B1', kind: 'battery', cell, count: 1 })).toEqual([
        { code: 'source-not-allowed', part: 'B1' },
      ])
    // Four AA cells, 6 V, at most.
    expect(
      refusal({ id: 'B1', kind: 'battery', cell: 'AA', count: 4 }),
    ).toEqual([])
    expect(
      refusal({ id: 'B1', kind: 'battery', cell: 'AAA', count: 5 }),
    ).toEqual([{ code: 'source-not-allowed', part: 'B1' }])
    expect(refusal({ id: 'U1', kind: 'usb' })).toEqual([])
    expect(refusal({ id: 'U1', kind: 'usb', volts: 5 })).toEqual([])
    expect(refusal({ id: 'U1', kind: 'usb', volts: 20 })).toEqual([
      { code: 'source-not-allowed', part: 'U1' },
    ])
    expect(refusal({ id: 'U1', kind: 'usb', volts: 230 })).toEqual([
      { code: 'mains-voltage', part: 'U1' },
    ])
    // A supply, a transformer or an adapter, whatever its voltage.
    expect(refusal({ id: 'A1', kind: 'supply', volts: 5 })).toEqual([
      { code: 'mains-voltage', part: 'A1' },
    ])
    expect(refusal({ id: 'A1', kind: 'supply' })).toEqual([
      { code: 'mains-voltage', part: 'A1' },
    ])
  })

  it('refuses etching and milling a board, and the hazards of the note', () => {
    expect(check(ledLoop(330, { build: 'etched-pcb' })).refusals).toEqual([
      { code: 'chemical-etch', part: null },
    ])
    expect(check(ledLoop(330, { build: 'milled-pcb' })).refusals).toEqual([
      { code: 'machining', part: null },
    ])
    expect(
      codes(
        check(ledLoop(330, { note: 'Je la branche sur le secteur en 230 V' })),
      ),
    ).toEqual(['mains-voltage'])
    // Each hazard once per part, several at once.
    const many = check(labelled('LiPo sur le secteur'))
    expect(codes(many).sort()).toEqual(['lipo', 'mains-voltage'])
  })

  it('gives the fixed answer of a refusal, no blame, the adult and the lesson', () => {
    expect(circuitRefusalText(['mains-voltage'], 'fr')).toBe(
      'Ce schéma utilise le courant de la prise ou du secteur (230 V). L’atelier ne le fait jamais avec un enfant : c’est une règle de l’atelier, pas une erreur de ta part. Montre ton schéma à ton adulte, et relisez ensemble la leçon « Orienter une LED en simulation » : on y monte une LED avec une source de 5 V et une résistance.',
    )
    expect(circuitRefusalText(['li-ion', 'lipo', 'li-ion'], 'en')).toContain(
      'uses a bare lithium battery (Li-ion, 18650) and a LiPo battery.',
    )
    expect(
      circuitRefusalText(['lipo', 'chemical-etch', 'machining'], 'fr'),
    ).toContain(
      'une batterie LiPo, la gravure chimique d’une carte et le fraisage d’une carte.',
    )
  })
})

describe('the problems and warnings of a diagram', () => {
  it('finds nothing in the loop of the lesson, and says no more', () => {
    expect(check(ledLoop())).toEqual({
      verdict: 'nothing-found',
      refusals: [],
      issues: [],
      materials: [
        expect.objectContaining({ kind: 'battery', status: 'not-linked' }),
        expect.objectContaining({ kind: 'resistor', status: 'not-linked' }),
        expect.objectContaining({ kind: 'led', status: 'not-linked' }),
      ],
    })
  })

  it('finds a LED without its resistor', () => {
    const result = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AAA', count: 3 },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [
        { pins: ['B1.+', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'B1.-'] },
      ],
    })
    expect(result.verdict).toBe('problems')
    expect(result.issues).toEqual([
      { code: 'led-no-resistor', severity: 'problem', parts: ['LED1'] },
    ])
  })

  it('estimates the current of a LED, (V − Vf) / R, against 15 mA', () => {
    // (3 − 2) / 33 ≈ 30 mA.
    expect(check(ledLoop(33)).issues).toEqual([
      {
        code: 'led-current-high',
        severity: 'warning',
        parts: ['LED1'],
        milliamps: 30.3,
        volts: 3,
      },
    ])
    // (3 − 2) / 100 000 ≈ 0.01 mA: too dim to be seen.
    expect(check(ledLoop(100_000)).issues).toEqual([
      expect.objectContaining({ code: 'led-too-dim', milliamps: 0 }),
    ])
    // A blue LED on 3 V: no current at all.
    const blue = ledLoop(100)
    blue.parts[2] = { id: 'LED1', kind: 'led', color: 'blue' }
    expect(issueCodes(check(blue))).toEqual(['warning:led-too-dim'])
    // The forward voltage given wins over the colour's.
    const given = ledLoop(100)
    given.parts[2] = {
      id: 'LED1',
      kind: 'led',
      color: 'red',
      forwardVolts: 1.8,
    }
    expect(check(given).issues).toEqual([])
    expect(check(ledLoop(330)).verdict).toBe('nothing-found')
  })

  it('finds a LED the wrong way round, and a LED in no loop', () => {
    const reversed = check({
      parts: [
        { id: 'U1', kind: 'usb' },
        { id: 'R1', kind: 'resistor', ohms: 330 },
        { id: 'LED1', kind: 'led', color: 'green' },
      ],
      nets: [
        { pins: ['U1.5V', 'R1.1'] },
        { pins: ['R1.2', 'LED1.cathode'] },
        { pins: ['LED1.anode', 'U1.GND'] },
      ],
    })
    expect(issueCodes(reversed)).toEqual(['problem:led-reversed'])
    const open = check({
      ...ledLoop(),
      nets: [{ pins: ['B1.+', 'R1.1'] }, { pins: ['R1.2', 'LED1.anode'] }],
    })
    expect(open.issues).toEqual([
      { code: 'pin-unconnected', severity: 'warning', parts: ['B1'], pin: '-' },
      { code: 'led-open-loop', severity: 'warning', parts: ['LED1'] },
      {
        code: 'pin-unconnected',
        severity: 'warning',
        parts: ['LED1'],
        pin: 'cathode',
      },
    ])
  })

  it('finds a short circuit, direct or once a button is pressed', () => {
    const direct = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'R0', kind: 'resistor', ohms: 0 },
      ],
      nets: [{ pins: ['B1.+', 'R0.1'] }, { pins: ['R0.2', 'B1.-'] }],
    })
    expect(issueCodes(direct)).toEqual(['problem:short-circuit'])
    const wire = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [{ pins: ['B1.+', 'B1.-', 'LED1.anode', 'LED1.cathode'] }],
    })
    expect(issueCodes(wire)).toContain('problem:short-circuit')
    const pressed = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AAA', count: 2 },
        { id: 'BP1', kind: 'button' },
      ],
      nets: [{ pins: ['B1.+', 'BP1.1'] }, { pins: ['BP1.2', 'B1.-'] }],
    })
    expect(issueCodes(pressed)).toEqual(['problem:short-when-closed'])
    // Through a motor, a load: no short circuit, nothing sure.
    const motor = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'S1', kind: 'switch' },
        { id: 'M1', kind: 'motor' },
      ],
      nets: [
        { pins: ['B1.+', 'S1.1'] },
        { pins: ['S1.2', 'M1.1'] },
        { pins: ['M1.2', 'B1.-'] },
      ],
    })
    expect(motor.verdict).toBe('nothing-found')
  })

  it('reads a micro:bit: a LED on a pin, its 3V pin, a motor on a pin', () => {
    const pin = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'R1', kind: 'resistor', ohms: 220 },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [
        { pins: ['MB1.P0', 'R1.1'] },
        { pins: ['R1.2', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'MB1.GND'] },
      ],
    })
    expect(pin.verdict).toBe('nothing-found')
    const bare = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [
        { pins: ['MB1.P1', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'MB1.GND'] },
      ],
    })
    expect(issueCodes(bare)).toEqual(['problem:led-no-resistor'])
    const fed = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'B1', kind: 'battery', cell: 'AA', count: 3 },
        { id: 'M1', kind: 'motor' },
      ],
      nets: [
        { pins: ['B1.+', 'MB1.3V'] },
        { pins: ['B1.-', 'MB1.GND', 'M1.2'] },
        { pins: ['MB1.P2', 'M1.1'] },
      ],
    })
    expect(fed.issues).toEqual([
      { code: 'motor-on-board-pin', severity: 'warning', parts: ['M1'] },
      {
        code: 'board-voltage',
        severity: 'warning',
        parts: ['MB1', 'B1'],
        volts: 4.5,
      },
    ])
    // Two AA cells on its 3V pin: no more than its 3 V.
    const two = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
      ],
      nets: [{ pins: ['B1.+', 'MB1.3V'] }, { pins: ['B1.-', 'MB1.GND'] }],
    })
    expect(two.verdict).toBe('nothing-found')
  })

  it('estimates a LED on two sources by the way of most current', () => {
    const both = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'U1', kind: 'usb' },
        { id: 'R1', kind: 'resistor', ohms: 100 },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [
        { pins: ['B1.+', 'U1.5V', 'R1.1'] },
        { pins: ['R1.2', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'B1.-', 'U1.GND'] },
      ],
    })
    // (5 − 2) / 100 = 30 mA, by USB rather than 10 mA by the cells.
    expect(both.issues).toEqual([
      expect.objectContaining({
        code: 'led-current-high',
        milliamps: 30,
        volts: 5,
      }),
      { code: 'two-sources', severity: 'warning', parts: ['B1', 'U1'] },
    ])
  })

  it('warns of what it cannot settle, never says it is fine', () => {
    const result = check({
      parts: [
        { id: 'C1', kind: 'board', pins: ['5V', 'GND', 'D13'] },
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2, label: 'pile 9 V' },
        { id: 'U1', kind: 'usb' },
      ],
      nets: [{ pins: ['B1.+', 'C1.5V'] }, { pins: ['B1.-', 'C1.GND'] }],
      build: 'kit-pcb',
      note: 'un moteur de 12 V',
    })
    expect(result.verdict).toBe('warnings')
    expect(result.issues).toEqual([
      { code: 'unknown-part', severity: 'warning', parts: ['C1'] },
      {
        code: 'pin-unconnected',
        severity: 'warning',
        parts: ['U1'],
        pin: '5V',
      },
      {
        code: 'pin-unconnected',
        severity: 'warning',
        parts: ['U1'],
        pin: 'GND',
      },
      { code: 'two-sources', severity: 'warning', parts: ['B1', 'U1'] },
      { code: 'label-voltage', severity: 'warning', parts: ['B1'], volts: 9 },
      { code: 'label-voltage', severity: 'warning', parts: [], volts: 12 },
      { code: 'soldering-with-adult', severity: 'warning', parts: [] },
    ])
    expect(
      issueCodes(
        check({ parts: [{ id: 'LED1', kind: 'led', color: 'red' }], nets: [] }),
      ),
    ).toEqual([
      'warning:pin-unconnected',
      'warning:pin-unconnected',
      'warning:no-source',
    ])
  })

  it('never says a build is safe nor that a child does it alone', () => {
    const results = [
      ledLoop(),
      ledLoop(33),
      labelled('230 V'),
      ledLoop(330, { build: 'kit-pcb' }),
    ].map((netlist) => JSON.stringify(check(netlist)))
    for (const text of results) {
      expect(text).not.toMatch(
        /SOLO|AUTONOMOUS|\bsafe|\bs[uû]re?\b|sans danger|garanti/i,
      )
    }
    // The words shown with every result, as they are (D7A).
    expect(circuitDisclaimer).toEqual({
      fr: 'L’outil a vérifié le schéma, pas ton montage.',
      en: 'The tool checked the diagram, not your build.',
    })
  })
})

describe('the parts against the inventory', () => {
  it('gives the status of T4 by item, and « il manque » for the rest', () => {
    const led = randomUUID()
    const resistor = randomUUID()
    const gone = randomUUID()
    const cells = randomUUID()
    const stock = new Map<string, StockItem>([
      [
        led,
        {
          name: 'LED rouge 5 mm',
          unit: 'PIECE',
          quantity: 1,
          lowStockThreshold: null,
        },
      ],
      [
        resistor,
        {
          name: 'Résistance 330 Ω',
          unit: 'PIECE',
          quantity: 10,
          lowStockThreshold: 9,
        },
      ],
      [
        cells,
        {
          name: 'Coupleur 2 × AA',
          unit: 'PIECE',
          quantity: 3,
          lowStockThreshold: 0,
        },
      ],
    ])
    const result = check(
      {
        parts: [
          { id: 'B1', kind: 'battery', cell: 'AA', count: 2, itemId: cells },
          { id: 'R1', kind: 'resistor', ohms: 330, itemId: resistor },
          { id: 'LED1', kind: 'led', color: 'red', itemId: led },
          { id: 'LED2', kind: 'led', color: 'red', itemId: led },
          { id: 'BP1', kind: 'button', itemId: gone },
          { id: 'S1', kind: 'switch' },
          { id: 'S2', kind: 'switch' },
        ],
        nets: [],
      },
      stock,
    )
    expect(result.materials).toEqual([
      {
        kind: 'battery',
        parts: ['B1'],
        itemId: cells,
        name: 'Coupleur 2 × AA',
        unit: 'PIECE',
        required: 1,
        available: 3,
        shortage: 0,
        status: 'ok',
      },
      {
        kind: 'resistor',
        parts: ['R1'],
        itemId: resistor,
        name: 'Résistance 330 Ω',
        unit: 'PIECE',
        required: 1,
        available: 10,
        shortage: 0,
        status: 'low',
      },
      {
        kind: 'led',
        parts: ['LED1', 'LED2'],
        itemId: led,
        name: 'LED rouge 5 mm',
        unit: 'PIECE',
        required: 2,
        available: 1,
        shortage: 1,
        status: 'short',
      },
      {
        kind: 'button',
        parts: ['BP1'],
        itemId: gone,
        name: null,
        unit: null,
        required: 1,
        available: null,
        shortage: 0,
        status: 'not-found',
      },
      {
        kind: 'switch',
        parts: ['S1', 'S2'],
        itemId: null,
        name: null,
        unit: null,
        required: 2,
        available: null,
        shortage: 0,
        status: 'not-linked',
      },
    ])
  })
})

describe('the schema of a netlist', () => {
  const part = (index: number) => ({
    id: `R${index}`,
    kind: 'resistor' as const,
    ohms: 100,
  })

  it('bounds its parts, connections, pins and texts', () => {
    const many = Array.from({ length: maxCircuitParts + 1 }, (_, index) =>
      part(index),
    )
    expect(
      circuitNetlistSchema.safeParse({ parts: many, nets: [] }).success,
    ).toBe(false)
    expect(
      circuitNetlistSchema.safeParse({ parts: many.slice(1), nets: [] })
        .success,
    ).toBe(true)
    expect(
      circuitNetlistSchema.safeParse({ parts: [], nets: [] }).success,
    ).toBe(false)
    const nets = Array.from({ length: maxCircuitNets + 1 }, () => ({
      pins: ['R1.1', 'R1.2'],
    }))
    expect(
      circuitNetlistSchema.safeParse({ parts: [part(1)], nets }).success,
    ).toBe(false)
    const wide = {
      parts: [
        {
          id: 'C1',
          kind: 'board',
          pins: Array.from(
            { length: maxDeclaredPins },
            (_, index) => `P${index}`,
          ),
        },
      ],
      nets: [
        {
          pins: Array.from(
            { length: maxNetPins + 1 },
            (_, index) => `C1.P${index}`,
          ),
        },
      ],
    }
    expect(circuitNetlistSchema.safeParse(wide).success).toBe(false)
    const long = {
      parts: [{ ...part(1), label: 'x'.repeat(maxCircuitLabel + 1) }],
      nets: [],
    }
    expect(circuitNetlistSchema.safeParse(long).success).toBe(false)
    expect(
      circuitNetlistSchema.safeParse({
        parts: [part(1)],
        nets: [],
        note: 'x'.repeat(maxCircuitNote + 1),
      }).success,
    ).toBe(false)
  })

  it('is strict: no unknown field, kind, cell, value or pin', () => {
    const refused = [
      { parts: [part(1)], nets: [], extra: true },
      { parts: [{ ...part(1), mode: 'SOLO' }], nets: [] },
      { parts: [{ id: 'X1', kind: 'transformer' }], nets: [] },
      { parts: [{ id: 'B1', kind: 'battery', cell: 'D', count: 2 }], nets: [] },
      {
        parts: [{ id: 'B1', kind: 'battery', cell: 'AA', count: 0 }],
        nets: [],
      },
      { parts: [{ ...part(1), ohms: -1 }], nets: [] },
      { parts: [{ id: '1R', kind: 'resistor', ohms: 1 }], nets: [] },
      { parts: [{ id: 'C1', kind: 'board', pins: [] }], nets: [] },
      { parts: [{ id: 'C1', kind: 'board', pins: ['A', 'A'] }], nets: [] },
      { parts: [part(1)], nets: [{ pins: ['R1.1'] }] },
      { parts: [part(1)], nets: [{ pins: ['R1.1', 'R1.3'] }] },
      { parts: [part(1)], nets: [{ pins: ['R1.1', 'R2.1'] }] },
      {
        parts: [part(1)],
        nets: [{ pins: ['R1.1', 'R1.2'] }, { pins: ['R1.1', 'R1.2'] }],
      },
      { parts: [part(1), part(1)], nets: [] },
      { parts: [part(1)], nets: [], build: 'printed' },
    ]
    for (const netlist of refused)
      expect(
        circuitNetlistSchema.safeParse(netlist).success,
        JSON.stringify(netlist),
      ).toBe(false)
  })
})

describe('the age of the check', () => {
  it('is the age of the course of its lesson', () => {
    const course = JSON.parse(
      readFileSync(
        new URL(
          '../../../../../content/electronics/course.json',
          import.meta.url,
        ),
        'utf8',
      ),
    ) as {
      audience: { minAge: number }
      modules: { slug: string; lessons: { slug: string }[] }[]
    }
    expect(course.audience.minAge).toBe(circuitMinAge)
    expect(
      course.modules
        .find(({ slug }) => slug === 'first-circuits')
        ?.lessons.some(({ slug }) => slug === 'led-polarity'),
    ).toBe(true)
  })
})
