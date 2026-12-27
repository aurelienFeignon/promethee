import { describe, expect, it } from 'vitest'
import {
  circuitFormBuilds,
  circuitFormCells,
  circuitFormKinds,
  circuitIssueGroups,
  circuitIssueValues,
  circuitMaterialWarns,
  circuitPartIdErrors,
  circuitPinChoices,
  circuitRefusedSources,
  netlistOf,
  newCircuitPart,
} from './circuit-form'
import type { CircuitFormKind, CircuitPartRow } from './circuit-form'
import { circuitNetlistSchema } from './index'
import type { CircuitCheck } from './index'

const row = (
  id: string,
  kind: CircuitFormKind,
  more: Partial<CircuitPartRow> = {},
): CircuitPartRow => ({
  id,
  kind,
  cell: 'AA',
  count: '3',
  ohms: '220',
  color: 'red',
  pins: '',
  label: '',
  itemId: '',
  ...more,
})

describe('the choices of the form', () => {
  it('never offers a mains supply, etching nor milling', () => {
    expect(circuitFormKinds).not.toContain('supply')
    expect(circuitFormKinds).toContain('battery')
    expect(circuitFormCells).toEqual(['AA', 'AAA', 'other'])
    expect(circuitFormBuilds).not.toContain('etched-pcb')
    expect(circuitFormBuilds).not.toContain('milled-pcb')
    expect(circuitFormBuilds).toContain('breadboard')
  })

  it('names a new part by the first number its prefix leaves free', () => {
    expect(newCircuitPart('resistor', []).id).toBe('R1')
    expect(
      newCircuitPart('resistor', [row('R1', 'resistor'), row('R3', 'resistor')])
        .id,
    ).toBe('R2')
    expect(newCircuitPart('battery', [])).toMatchObject({
      id: 'B1',
      cell: 'AA',
      count: '2',
    })
  })

  it('offers the pins of each part, those of a board as declared', () => {
    expect(
      circuitPinChoices([
        row(' R1 ', 'resistor'),
        row('C1', 'board', { pins: 'VIN, , bad pin' }),
      ]),
    ).toEqual([
      { value: 'R1.1', part: 'R1', pin: '1' },
      { value: 'R1.2', part: 'R1', pin: '2' },
      { value: 'C1.VIN', part: 'C1', pin: 'VIN' },
    ])
  })
})

describe('the netlist of the form', () => {
  it('joins the connections sharing a pin into one point', () => {
    expect(
      netlistOf({
        parts: [
          row('MB1', 'microbit'),
          row('C1', 'board', { pins: 'VIN, GND, ,D2', label: ' carte ' }),
          row('BZ1', 'buzzer'),
          row('S1', 'switch'),
        ],
        links: [
          { from: 'MB1.GND', to: 'BZ1.-' },
          { from: 'BZ1.-', to: 'C1.GND' },
          { from: 'MB1.P0', to: 'BZ1.+' },
          // A connection to itself, unknown or half made, is dropped.
          { from: 'S1.1', to: 'S1.1' },
          { from: 'S1.1', to: 'X9.1' },
          { from: '', to: 'S1.2' },
        ],
        build: '',
        note: '  une note  ',
      }),
    ).toEqual({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'C1', kind: 'board', pins: ['VIN', 'GND', 'D2'], label: 'carte' },
        { id: 'BZ1', kind: 'buzzer' },
        { id: 'S1', kind: 'switch' },
      ],
      nets: [
        { pins: ['MB1.GND', 'C1.GND', 'BZ1.-'] },
        { pins: ['MB1.P0', 'BZ1.+'] },
      ],
      note: 'une note',
    })
  })

  it('reads the values of cells, resistors and LEDs, with their item', () => {
    expect(
      netlistOf({
        parts: [
          row('B1', 'battery', { cell: 'AAA', count: ' 2 ' }),
          row('R1', 'resistor', { ohms: '4,7', itemId: 'item' }),
          row('LED1', 'led', { color: 'green' }),
          row('R2', 'resistor', { ohms: ' ' }),
        ],
        links: [],
        build: 'breadboard',
        note: ' ',
      }),
    ).toEqual({
      parts: [
        { id: 'B1', kind: 'battery', cell: 'AAA', count: 2 },
        { id: 'R1', kind: 'resistor', ohms: 4.7, itemId: 'item' },
        { id: 'LED1', kind: 'led', color: 'green' },
        { id: 'R2', kind: 'resistor', ohms: NaN },
      ],
      nets: [],
      build: 'breadboard',
    })
  })

  it('tells by row a part name taken or that is no name', () => {
    const values = {
      parts: [row('R1', 'resistor'), row('R1', 'resistor'), row('1 x', 'led')],
      links: [],
      build: '' as const,
      note: '',
    }
    const parsed = circuitNetlistSchema.safeParse(netlistOf(values))
    expect(parsed.success).toBe(false)
    const errors = circuitPartIdErrors(values, parsed.error!.issues)
    expect(errors.get(2)).toBe('circuitPartIdInvalid')
    expect([...errors.values()]).toContain('circuitPartIdTaken')
    expect(
      circuitPartIdErrors(values, [{ path: ['nets', 0, 'pins'] }]).size,
    ).toBe(0)
  })
})

describe('the result of a check', () => {
  const issue = (
    severity: 'problem' | 'warning',
    more: Partial<CircuitCheck['issues'][number]> = {},
  ) =>
    ({
      code: 'led-no-resistor',
      severity,
      parts: ['LED1', 'R1'],
      ...more,
    }) as CircuitCheck['issues'][number]

  it('gives the values of an issue, without what it lacks', () => {
    expect(circuitIssueValues(issue('problem'), 20)).toEqual({
      parts: 'LED1, R1',
      count: 2,
      pin: '',
      milliamps: 0,
      volts: 0,
      limit: 20,
    })
    expect(
      circuitIssueValues(
        issue('warning', { pin: 'P0', milliamps: 30, volts: 5 }),
        20,
      ),
    ).toMatchObject({ pin: 'P0', milliamps: 30, volts: 5 })
  })

  it('puts the problems apart from the warnings, and the sources refused', () => {
    const check = {
      verdict: 'problems',
      issues: [issue('warning'), issue('problem'), issue('warning')],
      refusals: [
        { code: 'several-sources', part: 'B1' },
        { code: 'several-sources', part: null },
        { code: 'lipo', part: 'B2' },
      ],
      materials: [],
    } as unknown as CircuitCheck
    const { problems, warnings } = circuitIssueGroups(check)
    expect(problems).toHaveLength(1)
    expect(warnings).toHaveLength(2)
    expect(circuitRefusedSources(check)).toEqual(['B1'])
    expect(circuitMaterialWarns('short')).toBe(true)
    expect(circuitMaterialWarns('not-found')).toBe(true)
    expect(circuitMaterialWarns('ok')).toBe(false)
  })
})
