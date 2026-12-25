import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  crossedAgeBounds,
  defaultValues,
  onStep,
  openscadDefines,
  templateIssues,
  templatePath,
  templateSourceSchema,
  templateValuesSchema,
} from '@promethee/contracts'
import type { TemplateSource } from '@promethee/contracts'
import {
  templateSource,
  templateSources,
} from '@promethee/contracts/template-catalog'

const folder = join(import.meta.dirname, '../../../../../content/stl-templates')
const slugs = ['box-with-lid', 'phone-stand'] as const
const sheet = (slug: string): unknown =>
  JSON.parse(readFileSync(join(folder, `${slug}.json`), 'utf8'))
const scad = (slug: string) =>
  readFileSync(join(folder, `${slug}.scad`), 'utf8')
const box = templateSourceSchema.parse(sheet('box-with-lid'))
const stand = templateSourceSchema.parse(sheet('phone-stand'))

describe('the catalog of the templates', () => {
  it('holds every sheet of the folder, in the order of the library', () => {
    expect(templateSources).toEqual([box, stand])
    expect(templateSource('phone-stand')).toBe(templateSources[1])
    expect(templateSource('text-keychain')).toBeUndefined()
    expect(templateSource(undefined)).toBeUndefined()
  })

  it('shows its safety block at exactly the three places of the page', () => {
    for (const source of templateSources)
      expect(source.displayOrder.safety).toEqual([
        'beforeParameters',
        'beforeSlicerChecks',
        'beforeDownload',
      ])
  })
})

/** Every string of a value, with its path. */
function strings(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (Array.isArray(value))
    return value.flatMap((item, index) => strings(item, `${path}[${index}]`))
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([key, item]) =>
      strings(item, `${path}.${key}`),
    )
  return []
}

/** Every object with `fr` or `en`, the texts of the sheet. */
function localized(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(localized)
  if (!value || typeof value !== 'object') return []
  const record = value as Record<string, unknown>
  if ('fr' in record || 'en' in record) return [record]
  return Object.values(record).flatMap(localized)
}

describe('the reviewed templates', () => {
  it.each(slugs)('%s is valid, in French and in English', (slug) => {
    const raw = sheet(slug)
    expect(templateSourceSchema.safeParse(raw).success).toBe(true)
    const texts = localized(raw)
    expect(texts.length).toBeGreaterThan(10)
    for (const text of texts) {
      expect(Object.keys(text).sort()).toEqual(['en', 'fr'])
      expect(String(text.fr).trim()).not.toBe('')
      expect(String(text.en).trim()).not.toBe('')
    }
    for (const [path, value] of strings(raw))
      expect(value.trim(), path).not.toBe('')
  })

  it.each(slugs)(
    '%s declares the bounds of its .scad, comment and assert',
    (slug) => {
      const source = templateSourceSchema.parse(sheet(slug))
      const text = scad(slug)
      for (const {
        name,
        default: value,
        min,
        step,
        max,
      } of source.parameters) {
        const line = new RegExp(
          `^${name} = (-?[\\d.]+); // \\[(-?[\\d.]+):(-?[\\d.]+):(-?[\\d.]+)\\]$`,
          'm',
        ).exec(text)
        expect(line, name).not.toBeNull()
        expect(line!.slice(1).map(Number), name).toEqual([
          value,
          min,
          step,
          max,
        ])
        const assertion = new RegExp(
          `assert\\(in_range\\(${name}, (-?[\\d.]+), (-?[\\d.]+)\\)`,
        ).exec(text)
        expect(assertion, name).not.toBeNull()
        expect(assertion!.slice(1).map(Number), name).toEqual([min, max])
      }
      // No customizer variable the sheet does not declare.
      const declared = [...text.matchAll(/^([a-z_]+) = .*\/\/ \[/gm)].map(
        ([, name]) => name,
      )
      expect(declared).toEqual(source.parameters.map(({ name }) => name))
    },
  )

  it('keeps the rule of the phone stand in its .scad', () => {
    expect(scad('phone-stand')).toContain(
      'assert(lip_height >= min_lip_height - 1e-9',
    )
    expect(scad('phone-stand')).toContain('ceil(min_lip_height)')
  })

  it('refuses a sheet that strays from the format', () => {
    const raw = sheet('phone-stand') as TemplateSource
    const refused = (change: (copy: TemplateSource) => void) => {
      const copy = structuredClone(raw)
      change(copy)
      return templateSourceSchema.safeParse(copy).success
    }
    expect(refused((copy) => Object.assign(copy, { extra: 1 }))).toBe(false)
    expect(refused((copy) => (copy.file = 'other.scad'))).toBe(false)
    expect(
      refused((copy) =>
        Object.assign(copy.openscad, { parameterPassing: '-p' }),
      ),
    ).toBe(false)
    expect(
      refused((copy) => Object.assign(copy.openscad, { version: '2021.01' })),
    ).toBe(false)
    expect(refused((copy) => (copy.parameters[0]!.name = '$fn'))).toBe(false)
    expect(
      refused((copy) => (copy.parameters[1]!.name = copy.parameters[0]!.name)),
    ).toBe(false)
    // A default past the age bounds.
    expect(refused((copy) => (copy.parameters[2]!.default = 85))).toBe(false)
    expect(refused((copy) => (copy.parameters[0]!.min = 80))).toBe(false)
    expect(refused((copy) => (copy.parameters[0]!.step = 0.25))).toBe(false)
    expect(
      refused((copy) => (copy.parameters[0]!.ageBounds = { min: 50, max: 75 })),
    ).toBe(false)
    expect(
      refused((copy) => (copy.parameters[0]!.ageBounds = { min: 60, max: 75 })),
    ).toBe(false)
    expect(
      refused((copy) => (copy.parameters[2]!.ageBoundsNote = undefined)),
    ).toBe(false)
    expect(refused((copy) => (copy.parameters[3]!.default = 5))).toBe(false)
    expect(
      refused((copy) => (copy.parameters = copy.parameters.slice(0, 2))),
    ).toBe(false)
    expect(
      refused(
        (copy) => (copy.constraints![0]!.rule = 'lip_height >= 0' as never),
      ),
    ).toBe(false)
    expect(refused((copy) => (copy.constraints![0]!.min = 'ceil(1)'))).toBe(
      false,
    )
    expect(
      refused((copy) =>
        Object.assign(copy.constraints![0]!.message, { en: 'Too low.' }),
      ),
    ).toBe(false)
    expect(refused((copy) => copy.displayOrder.safety.reverse())).toBe(false)
    expect(refused((copy) => (copy.title.en = ' '))).toBe(false)
  })
})

describe('the values of a template', () => {
  it('compares steps in whole tenths', () => {
    expect(onStep(0.3, 0.1, 0.1)).toBe(true)
    expect(onStep(2, 1.6, 0.4)).toBe(true)
    expect(onStep(2.2, 1.6, 0.4)).toBe(false)
    expect(onStep(0.25, 0.1, 0.1)).toBe(false)
    expect(onStep(12.5, 7, 0.5)).toBe(true)
  })

  it('accepts the defaults and tells each issue', () => {
    expect(templateIssues(box, defaultValues(box))).toEqual([])
    const values = { ...defaultValues(box) }
    expect(
      templateIssues(box, {
        ...values,
        inner_length: 19,
        inner_width: 111,
        inner_height: 12.5,
        wall: '2',
        clearance: Number.NaN,
        $fn: 64,
      }),
    ).toEqual([
      { name: '$fn', code: 'UNKNOWN' },
      { name: 'inner_length', code: 'BELOW_MIN', limit: 20 },
      { name: 'inner_width', code: 'ABOVE_MAX', limit: 110 },
      { name: 'inner_height', code: 'OFF_STEP', step: 1 },
      { name: 'wall', code: 'NOT_A_NUMBER' },
      { name: 'clearance', code: 'NOT_A_NUMBER' },
    ])
    const missing: Record<string, number> = { ...values }
    delete missing.wall
    expect(templateIssues(box, missing)).toEqual([
      { name: 'wall', code: 'MISSING' },
    ])
  })

  it('keeps the age bounds until the adult confirms', () => {
    const values = { ...defaultValues(box), inner_length: 90 }
    expect(templateIssues(box, values)).toEqual([
      { name: 'inner_length', code: 'AGE_BOUND', limit: 80 },
    ])
    expect(templateIssues(box, values, { adultConfirmed: true })).toEqual([])
    expect(crossedAgeBounds(box, values).map(({ name }) => name)).toEqual([
      'inner_length',
    ])
    expect(crossedAgeBounds(box, defaultValues(box))).toEqual([])
    // A lower age bound, above the physical one, as a sheet may have.
    const raised = {
      ...box,
      parameters: box.parameters.map((parameter) =>
        parameter.name === 'wall'
          ? { ...parameter, ageBounds: { min: 2, max: 3.2 } }
          : parameter,
      ),
    }
    expect(
      templateIssues(raised, { ...defaultValues(box), wall: 1.6 }),
    ).toEqual([{ name: 'wall', code: 'AGE_BOUND', limit: 2 }])
    const stand_ = { ...defaultValues(stand), stand_width: 35 }
    expect(templateIssues(stand, stand_)).toEqual([
      { name: 'stand_width', code: 'BELOW_MIN', limit: 40 },
    ])
  })

  it('applies the rule of the stand, in degrees, with its minimum', () => {
    const values = { ...defaultValues(stand), lip_height: 7 }
    // 12 × cos 65° + 2 = 7.07: at least 8 mm.
    expect(templateIssues(stand, values)).toEqual([
      expect.objectContaining({ name: 'lip_height', code: 'RULE', min: 8 }),
    ])
    expect(templateIssues(stand, { ...values, lip_height: 8 })).toEqual([])
    // 7 × cos 55° + 2 = 6.02: at least 7 mm.
    const thin = { ...defaultValues(stand), phone_thickness: 7, tilt_angle: 55 }
    expect(templateIssues(stand, { ...thin, lip_height: 6 })).toEqual([
      expect.objectContaining({ code: 'RULE', min: 7 }),
    ])
    // The rule reads valid numbers only.
    expect(
      templateIssues(stand, { ...values, tilt_angle: 90 }).map(
        ({ code }) => code,
      ),
    ).toEqual(['ABOVE_MAX'])
    // The age bounds do not hide it.
    expect(
      templateIssues(stand, { ...values, stand_width: 90 }).map(
        ({ code }) => code,
      ),
    ).toEqual(['AGE_BOUND', 'RULE'])
  })

  it('validates with Zod, each issue on its field', () => {
    const schema = templateValuesSchema(box)
    expect(schema.parse(defaultValues(box))).toEqual(defaultValues(box))
    const refused = schema.safeParse({ ...defaultValues(box), wall: 5 })
    expect(refused.success).toBe(false)
    expect(refused.error?.issues).toEqual([
      expect.objectContaining({ path: ['wall'], message: 'ABOVE_MAX' }),
    ])
  })
})

describe('the arguments of OpenSCAD', () => {
  it('passes each declared name with -D, numbers as numbers', () => {
    expect(openscadDefines(box, defaultValues(box))).toEqual([
      '-D',
      'inner_length=60',
      '-D',
      'inner_width=40',
      '-D',
      'inner_height=25',
      '-D',
      'wall=2',
      '-D',
      'clearance=0.3',
    ])
    expect(
      openscadDefines(box, { ...defaultValues(box), wall: 2.4000000000000004 }),
    ).toContain('wall=2.4')
  })

  it('passes the age bounds the adult confirmed', () => {
    expect(
      openscadDefines(box, { ...defaultValues(box), inner_length: 110 }),
    ).toContain('inner_length=110')
  })

  it('refuses $fn, unknown names and invalid values', () => {
    const values = defaultValues(box)
    expect(() => openscadDefines(box, { ...values, $fn: 128 })).toThrow(
      'UNKNOWN',
    )
    expect(() => openscadDefines(box, { ...values, colour: 1 })).toThrow(
      'UNKNOWN',
    )
    expect(() => openscadDefines(box, { ...values, wall: '2' })).toThrow(
      'NOT_A_NUMBER',
    )
    expect(() => openscadDefines(box, { ...values, wall: 3.6 })).toThrow(
      'ABOVE_MAX',
    )
    expect(() =>
      openscadDefines(stand, { ...defaultValues(stand), lip_height: 5 }),
    ).toThrow('RULE')
  })
})

describe('the address of a template', () => {
  it('carries the values to prefill', () => {
    expect(templatePath('box-with-lid')).toBe('/library/templates/box-with-lid')
    expect(templatePath('box-with-lid', { inner_length: 70, wall: 2.4 })).toBe(
      '/library/templates/box-with-lid?inner_length=70&wall=2.4',
    )
  })
})
