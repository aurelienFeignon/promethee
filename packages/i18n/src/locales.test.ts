import { describe, expect, it } from 'vitest'
import {
  fallbackLocale,
  formatDate,
  formatNumber,
  resolveLocale,
} from './locales'

describe('resolveLocale', () => {
  it.each([
    [undefined, 'fr'],
    ['', 'fr'],
    ['en', 'en'],
    ['EN-gb', 'en'],
    ['de, en-GB;q=0.8, fr;q=0.5', 'en'],
    ['fr;q=0.4, en;q=0.9', 'en'],
    ['en;q=0, fr;q=0.1', 'fr'],
    ['en;q=2', 'fr'],
    ['en;q=abc, de', 'fr'],
    ['de, es', 'fr'],
  ])('resolves %j to %s', (header, locale) => {
    expect(resolveLocale(header)).toBe(locale)
  })

  it('falls back to French', () => {
    expect(fallbackLocale).toBe('fr')
  })
})

describe('formatters', () => {
  it('formats numbers with the locale conventions and options', () => {
    expect(formatNumber(1234.5, 'en')).toBe('1,234.5')
    expect(formatNumber(1234.5, 'fr')).toBe('1\u202f234,5')
    expect(formatNumber(0.25, 'fr', { style: 'percent' })).toBe('25\u00a0%')
  })

  it('formats dates with the locale conventions and options', () => {
    const date = new Date(Date.UTC(2026, 2, 1, 12))
    const options = { dateStyle: 'long', timeZone: 'UTC' } as const
    expect(formatDate(date, 'fr', options)).toBe('1 mars 2026')
    expect(formatDate(date, 'en', options)).toBe('March 1, 2026')
    expect(formatDate(date, 'en', { timeZone: 'UTC' })).toBe('3/1/2026')
  })
})
