import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  circuitDisclaimer,
  circuitLessons,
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
    ['accu 3V7', 'li-ion'],
    ['4v2', 'li-ion'],
    ['Li\uFE0F-ion', 'li-ion'],
    ['sec\u200Eteur', 'mains-voltage'],
    ['LiPo 11v1', 'lipo'],
    ['chargeur', 'charger'],
    ['power bank', 'charger'],
    ['batterie externe', 'charger'],
    ['phone charger', 'charger'],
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
    // A name glued to a version is no voltage.
    'esp32v2',
    'rp2040v1',
    'charger le programme sur la carte',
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
    for (const cell of ['9V', 'other'])
      expect(refusal({ id: 'B1', kind: 'battery', cell, count: 1 })).toEqual([
        { code: 'source-not-allowed', part: 'B1' },
      ])
    // A button cell, which a younger child could swallow.
    expect(
      refusal({ id: 'B1', kind: 'battery', cell: 'button', count: 1 }),
    ).toEqual([{ code: 'button-cell', part: 'B1' }])
    // A cell said AA, whose label names a lithium or above 6 V.
    expect(
      refusal({
        id: 'B1',
        kind: 'battery',
        cell: 'AA',
        count: 1,
        label: 'accu 3V7',
      }),
    ).toEqual([{ code: 'li-ion', part: 'B1' }])
    expect(
      refusal({
        id: 'B1',
        kind: 'battery',
        cell: 'AA',
        count: 2,
        label: 'pile 9 V',
      }),
    ).toEqual([{ code: 'source-not-allowed', part: 'B1' }])
    // « batterie12v », glued to its word, is still read at 12 V.
    expect(
      refusal({
        id: 'B1',
        kind: 'battery',
        cell: 'AA',
        count: 2,
        label: 'batterie12v',
      }),
    ).toEqual([{ code: 'source-not-allowed', part: 'B1' }])
    // A written 12v on a holder: above 6 V.
    expect(
      refusal({
        id: 'B1',
        kind: 'battery',
        cell: 'AA',
        count: 2,
        label: '12v',
      }),
    ).toEqual([{ code: 'source-not-allowed', part: 'B1' }])
    // A power bank said to be AA cells: refused by its label.
    expect(
      refusal({
        id: 'B1',
        kind: 'battery',
        cell: 'AA',
        count: 4,
        label: 'power bank',
      }),
    ).toEqual([{ code: 'charger', part: 'B1' }])
    for (const kind of ['board', 'other'])
      expect(
        refusal({ id: 'C1', kind, pins: ['VIN'], label: 'entrée 12 V' }),
      ).toEqual([{ code: 'source-not-allowed', part: 'C1' }])
    // USB is the computer's 5 V: never a charger nor a power bank.
    for (const label of [
      'chargeur de téléphone',
      'power bank',
      'batterie externe',
      'batterie USB',
    ])
      expect(refusal({ id: 'U1', kind: 'usb', label })).toEqual([
        { code: 'charger', part: 'U1' },
      ])
    expect(refusal({ id: 'U1', kind: 'usb', label: 'USB 9 V' })).toEqual([
      { code: 'source-not-allowed', part: 'U1' },
    ])
    expect(
      refusal({ id: 'U1', kind: 'usb', label: 'USB de l’ordinateur, 5 V' }),
    ).toEqual([])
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

  it('keeps one source per build, and six volts in all', () => {
    const holder = (id: string) =>
      ({ id, kind: 'battery', cell: 'AA', count: 4 }) as const
    // Two holders of four AA cells in series: 12 V.
    const series = check({
      parts: [
        holder('B1'),
        holder('B2'),
        { id: 'R1', kind: 'resistor', ohms: 330 },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [
        { pins: ['B1.+', 'B2.-'] },
        { pins: ['B2.+', 'R1.1'] },
        { pins: ['R1.2', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'B1.-'] },
      ],
    })
    expect(series.verdict).toBe('refused')
    expect(series.refusals).toEqual([
      { code: 'source-not-allowed', part: null },
      { code: 'several-sources', part: 'B1' },
      { code: 'several-sources', part: 'B2' },
    ])
    expect(series.issues).toEqual([])
    // Four AA cells and USB, in parallel.
    const parallel = check({
      parts: [holder('B1'), { id: 'U1', kind: 'usb' }],
      nets: [{ pins: ['B1.+', 'U1.5V'] }, { pins: ['B1.-', 'U1.GND'] }],
    })
    expect(parallel.refusals).toEqual([
      { code: 'several-sources', part: 'B1' },
      { code: 'several-sources', part: 'U1' },
    ])
    // Twenty-four holders, the most parts there can be.
    const many = check({
      parts: Array.from({ length: 24 }, (_, index) => holder(`B${index}`)),
      nets: [],
    })
    expect(codes(many)).toContain('source-not-allowed')
    expect(
      codes(many).filter((code) => code === 'several-sources'),
    ).toHaveLength(24)
    // A micro:bit fed by the cells is no source of its own.
    const board = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'B1', kind: 'battery', cell: 'AAA', count: 2 },
      ],
      nets: [{ pins: ['B1.+', 'MB1.3V'] }, { pins: ['B1.-', 'MB1.GND'] }],
    })
    expect(board.refusals).toEqual([])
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
      'Ce schéma utilise le courant de la prise ou du secteur (230 V). L’atelier ne le fait jamais avec un enfant : c’est une règle de l’atelier, pas une erreur de ta part. Si c’est déjà monté ou branché, ne touche plus rien, éloigne-toi et appelle l’adulte. Sinon, montre ton schéma à ton adulte, et relisez ensemble la leçon « Orienter une LED en simulation » : on y place, dans le simulateur, une LED avec une source de 5 V et une résistance.',
    )
    expect(circuitRefusalText(['charger'], 'en')).toBe(
      'This diagram uses a charger or a power bank (USB comes from the computer). The workshop never does that with a child: it is a rule of the workshop, not a mistake of yours. If it is already built or plugged in, stop touching anything, move away and call the adult. Otherwise, show your diagram to your adult, and read the lesson “Orient an LED in a simulator” again together: in the simulator, it places an LED with a 5 V source and a resistor.',
    )
    expect(circuitRefusalText(['button-cell'], 'fr')).toContain(
      'une pile bouton, qu’un enfant plus petit pourrait avaler.',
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
    // A forward voltage above the colour's: the colour's, more current.
    const higher = ledLoop(100)
    higher.parts[2] = {
      id: 'LED1',
      kind: 'led',
      color: 'red',
      forwardVolts: 2.9,
    }
    expect(issueCodes(check(higher))).toEqual([])
    const lower = ledLoop(33)
    lower.parts[2] = {
      id: 'LED1',
      kind: 'led',
      color: 'red',
      forwardVolts: 2.9,
    }
    expect(check(lower).issues).toEqual([
      expect.objectContaining({ code: 'led-current-high', milliamps: 30.3 }),
    ])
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
    expect(issueCodes(motor)).toEqual(['warning:motor-with-adult'])
  })

  it('finds a resistor too low across a source', () => {
    const across = (ohms: number) =>
      check({
        parts: [
          { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
          { id: 'R1', kind: 'resistor', ohms },
        ],
        nets: [{ pins: ['B1.+', 'R1.1'] }, { pins: ['R1.2', 'B1.-'] }],
      })
    // 3 V on 0.01 Ω or 0.1 Ω: far above 0.5 A, a short circuit.
    expect(issueCodes(across(0.01))).toEqual(['problem:short-circuit'])
    expect(issueCodes(across(0.1))).toEqual(['problem:short-circuit'])
    // 3 V on 10 Ω: 300 mA, 0.9 W, it heats up.
    expect(across(10).issues).toEqual([
      {
        code: 'resistor-hot',
        severity: 'problem',
        parts: ['R1'],
        milliamps: 300,
        volts: 3,
      },
    ])
    // 3 V on 100 Ω: 0.09 W, under 0.125 W.
    expect(across(100).issues).toEqual([])
    // A button that closes on 1 Ω: 3 A once pressed.
    const button = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'BP1', kind: 'button' },
        { id: 'R1', kind: 'resistor', ohms: 1 },
      ],
      nets: [
        { pins: ['B1.+', 'BP1.1'] },
        { pins: ['BP1.2', 'R1.1'] },
        { pins: ['R1.2', 'B1.-'] },
      ],
    })
    expect(issueCodes(button)).toEqual(['problem:short-when-closed'])
    // Through a LED, the resistor is not alone across the source.
    expect(check(ledLoop(10)).issues).toEqual([
      expect.objectContaining({ code: 'led-current-high' }),
    ])
  })

  it('reads a short from the 3V pin of a micro:bit above its 90 mA', () => {
    const across = (ohms: number) =>
      check({
        parts: [
          { id: 'MB1', kind: 'microbit' },
          { id: 'R1', kind: 'resistor', ohms },
        ],
        nets: [{ pins: ['MB1.3V', 'R1.1'] }, { pins: ['R1.2', 'MB1.GND'] }],
      })
    // 150 mA: under the 0.5 A of cells, over the 90 mA of the 3V pin.
    expect(issueCodes(across(22))).toEqual(['problem:short-circuit'])
    // 70 mA: no short, but 0.23 W in the resistor.
    expect(issueCodes(across(47))).toEqual(['problem:resistor-hot'])
    // 92 mA is just above the limit, 89 mA just under it.
    expect(issueCodes(across(36))).toEqual(['problem:short-circuit'])
    expect(issueCodes(across(37))).toEqual(['problem:resistor-hot'])
    const pressed = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'S1', kind: 'button' },
        { id: 'R1', kind: 'resistor', ohms: 22 },
      ],
      nets: [
        { pins: ['MB1.3V', 'S1.1'] },
        { pins: ['S1.2', 'R1.1'] },
        { pins: ['R1.2', 'MB1.GND'] },
      ],
    })
    expect(issueCodes(pressed)).toEqual(['problem:short-when-closed'])
  })

  it('keeps the 0.5 A of cells, even when they feed a micro:bit', () => {
    const onCells = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'R1', kind: 'resistor', ohms: 22 },
      ],
      nets: [{ pins: ['B1.+', 'R1.1'] }, { pins: ['R1.2', 'B1.-'] }],
    })
    expect(issueCodes(onCells)).toEqual(['problem:resistor-hot'])
    // The cells feed the 3V pin: they are the source, not the micro:bit.
    const fed = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'MB1', kind: 'microbit' },
        { id: 'R1', kind: 'resistor', ohms: 22 },
      ],
      nets: [
        { pins: ['B1.+', 'MB1.3V', 'R1.1'] },
        { pins: ['B1.-', 'MB1.GND', 'R1.2'] },
      ],
    })
    expect(fed.issues).toEqual([
      expect.objectContaining({ code: 'resistor-hot', parts: ['R1'] }),
    ])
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
    expect(fed.verdict).toBe('problems')
    expect(fed.issues).toEqual([
      {
        code: 'board-voltage',
        severity: 'problem',
        parts: ['MB1', 'B1'],
        pin: '3V',
        volts: 4.5,
      },
      { code: 'motor-on-board-pin', severity: 'warning', parts: ['M1'] },
      { code: 'motor-with-adult', severity: 'warning', parts: ['M1'] },
    ])
    // Above 3.3 V on a pin P0 to P2, and the + on GND.
    for (const pin of ['P0', 'P1', 'P2'])
      expect(
        check({
          parts: [
            { id: 'MB1', kind: 'microbit' },
            { id: 'U1', kind: 'usb' },
          ],
          nets: [
            { pins: ['U1.5V', `MB1.${pin}`] },
            { pins: ['U1.GND', 'MB1.GND'] },
          ],
        }).issues,
      ).toContainEqual({
        code: 'board-voltage',
        severity: 'problem',
        parts: ['MB1', 'U1'],
        pin,
        volts: 5,
      })
    const reversed = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
      ],
      nets: [{ pins: ['B1.+', 'MB1.GND'] }, { pins: ['B1.-', 'MB1.3V'] }],
    })
    expect(issueCodes(reversed)).toEqual(['problem:board-reversed'])
    // USB on P0 once a switch is closed; through a resistor, not settled.
    const through = (part: CircuitNetlistInput['parts'][number]) =>
      check({
        parts: [
          { id: 'MB1', kind: 'microbit' },
          { id: 'U1', kind: 'usb' },
          part,
        ],
        nets: [
          { pins: ['U1.5V', `${part.id}.1`] },
          { pins: [`${part.id}.2`, 'MB1.P0'] },
          { pins: ['U1.GND', 'MB1.GND'] },
        ],
      })
    expect(issueCodes(through({ id: 'S1', kind: 'switch' }))).toEqual([
      'problem:board-voltage',
    ])
    expect(
      issueCodes(through({ id: 'R1', kind: 'resistor', ohms: 330 })),
    ).toEqual([])
    // A LED fed by the cells and by the 3V pin they feed: the most current.
    const fedLed = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'R1', kind: 'resistor', ohms: 330 },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [
        { pins: ['B1.+', 'MB1.3V', 'R1.1'] },
        { pins: ['R1.2', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'B1.-', 'MB1.GND'] },
      ],
    })
    expect(fedLed.issues).toEqual([])
    // Two AA cells on its 3V pin: no more than its 3.3 V.
    const two = check({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
      ],
      nets: [{ pins: ['B1.+', 'MB1.3V'] }, { pins: ['B1.-', 'MB1.GND'] }],
    })
    expect(two.verdict).toBe('nothing-found')
  })

  it('estimates a LED on USB, (5 − 2) / 100 = 30 mA', () => {
    const usb = check({
      parts: [
        { id: 'U1', kind: 'usb' },
        { id: 'R1', kind: 'resistor', ohms: 100 },
        { id: 'LED1', kind: 'led', color: 'red' },
      ],
      nets: [
        { pins: ['U1.5V', 'R1.1'] },
        { pins: ['R1.2', 'LED1.anode'] },
        { pins: ['LED1.cathode', 'U1.GND'] },
      ],
    })
    expect(usb.issues).toEqual([
      expect.objectContaining({
        code: 'led-current-high',
        milliamps: 30,
        volts: 5,
      }),
    ])
  })

  it('warns of what it cannot settle, never says it is fine', () => {
    const result = check({
      parts: [
        { id: 'C1', kind: 'board', pins: ['5V', 'GND', 'D13'] },
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'R1', kind: 'resistor', ohms: 330, label: 'pour 12 V' },
      ],
      nets: [{ pins: ['B1.+', 'C1.5V'] }, { pins: ['B1.-', 'C1.GND'] }],
      build: 'kit-pcb',
      note: 'un moteur de 12 V',
    })
    expect(result.verdict).toBe('warnings')
    expect(result.issues).toEqual([
      { code: 'unknown-part', severity: 'warning', parts: ['C1'] },
      { code: 'pin-unconnected', severity: 'warning', parts: ['R1'], pin: '1' },
      { code: 'pin-unconnected', severity: 'warning', parts: ['R1'], pin: '2' },
      { code: 'label-voltage', severity: 'warning', parts: ['R1'], volts: 12 },
      { code: 'label-voltage', severity: 'warning', parts: [], volts: 12 },
      { code: 'soldering-with-adult', severity: 'warning', parts: [] },
    ])
    // Cutting the legs on a breadboard, a buzzer near the ear.
    const buzzer = check({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
        { id: 'BZ1', kind: 'buzzer' },
      ],
      nets: [{ pins: ['B1.+', 'BZ1.+'] }, { pins: ['BZ1.-', 'B1.-'] }],
      build: 'breadboard',
    })
    expect(issueCodes(buzzer)).toEqual([
      'warning:cut-legs',
      'warning:buzzer-ear',
    ])
    expect(issueCodes(check(ledLoop(330, { build: 'clips' })))).toEqual([
      'warning:cut-legs',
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

describe('the lessons of the check', () => {
  it('are lessons of the content, in the order a child does them', () => {
    expect(circuitLessons.map(({ id }) => id)).toEqual([
      'led-polarity',
      'electrical-safety',
      'run-on-batteries',
    ])
    for (const { lessons } of circuitLessons)
      for (const { courseSlug, moduleSlug, lessonSlug } of lessons) {
        const course = JSON.parse(
          readFileSync(
            new URL(
              `../../../../../content/${courseSlug}/course.json`,
              import.meta.url,
            ),
            'utf8',
          ),
        ) as { modules: { slug: string; lessons: { slug: string }[] }[] }
        expect(
          course.modules
            .find(({ slug }) => slug === moduleSlug)
            ?.lessons.map(({ slug }) => slug),
        ).toContain(lessonSlug)
      }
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
