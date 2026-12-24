import { describe, expect, it } from 'vitest'
import { coverable, formatQuantity, parseWholeNumber } from './index.js'
import type { ProjectMaterial } from './index.js'

describe('parseWholeNumber', () => {
  it('reads a whole number within its bounds only', () => {
    expect(parseWholeNumber('12', 1, 20)).toBe(12)
    expect(parseWholeNumber('0', 1, 20)).toBeNull()
    expect(parseWholeNumber('21', 1, 20)).toBeNull()
    for (const text of ['', '1.5', '-1', ' 3', 'x'])
      expect(parseWholeNumber(text, 0, 20)).toBeNull()
  })
})

describe('formatQuantity', () => {
  const t = (key: string, { count }: { count: number }) => `${key}:${count}`
  it('formats a quantity in its unit, signed on demand', () => {
    expect(formatQuantity(t, 'GRAM', 750)).toBe('inventory:quantityGRAM:750')
    expect(formatQuantity(t, 'PIECE', -3, true)).toBe(
      '−inventory:quantityPIECE:3',
    )
    expect(formatQuantity(t, 'METER', 2, true)).toBe(
      '+inventory:quantityMETER:2',
    )
  })
})

describe('coverable', () => {
  const line = (id: string, status: ProjectMaterial['status']) =>
    ({ id, status }) as ProjectMaterial
  it('keeps the lines the stock covers and not blocked', () => {
    const lines = [line('a', 'ok'), line('b', 'short'), line('c', 'low')]
    expect(coverable(lines).map(({ id }) => id)).toEqual(['a', 'c'])
    expect(
      coverable(lines, new Map([['c', null]])).map(({ id }) => id),
    ).toEqual(['a'])
  })
})
