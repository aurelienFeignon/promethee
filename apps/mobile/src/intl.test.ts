import { createI18n, resources } from '@promethee/i18n'
import type { Locale } from '@promethee/i18n'

/**
 * Hermes on Android has Intl.NumberFormat, DateTimeFormat and
 * getCanonicalLocales, but neither Intl.PluralRules nor Intl.Locale. The
 * tests remove both from Node, as on the phone, before loading the polyfill.
 */
const native = { PluralRules: Intl.PluralRules, Locale: Intl.Locale }
const intl = Intl as unknown as Record<string, unknown>

function withoutHermesIntl() {
  delete intl.PluralRules
  delete intl.Locale
}

function loadPolyfill() {
  jest.isolateModules(() => jest.requireActual('./intl'))
}

afterEach(() => {
  Object.assign(intl, native)
})

const progress = 'curriculum:lessonsProgress'

test('without plural rules, i18next-icu shows the raw ICU message', async () => {
  withoutHermesIntl()
  const i18n = await createI18n('fr')
  expect(i18n.t(progress, { completed: 1, total: 3 })).toContain('{total')
})

test('the polyfill formats the plurals of both languages', async () => {
  withoutHermesIntl()
  loadPolyfill()
  expect(typeof Intl.PluralRules).toBe('function')
  const fr = await createI18n('fr')
  expect(fr.t(progress, { completed: 1, total: 3 })).toBe('1/3 leçons')
  expect(fr.t(progress, { completed: 0, total: 1 })).toBe('0/1 leçon')
  const en = await createI18n('en')
  expect(en.t(progress, { completed: 1, total: 3 })).toBe('1/3 lessons')
  expect(en.t(progress, { completed: 1, total: 1 })).toBe('1/1 lesson')
})

test('the polyfill keeps the plural rules of the engine', () => {
  loadPolyfill()
  expect(Intl.PluralRules).toBe(native.PluralRules)
})

type Messages = { [key: string]: string | Messages }

function keys(messages: Messages, prefix = ''): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [`${prefix}${key}`]
      : keys(value, `${prefix}${key}.`),
  )
}

/** A value for each argument of the message, of the type it asks for. */
function sampleValues(message: string) {
  const values: Record<string, unknown> = {}
  for (const [, name = '', type] of message.matchAll(
    /\{(\w+)(?:,\s*(\w+))?/g,
  )) {
    values[name] =
      type === 'number' || type === 'plural' || type === 'selectordinal'
        ? 2
        : type === 'date' || type === 'time'
          ? new Date('2026-12-24T10:00:00Z')
          : 'IN_PROGRESS'
  }
  return values
}

test.each<Locale>(['fr', 'en'])(
  'every ICU message of %s formats without the engine plural rules',
  async (locale) => {
    withoutHermesIntl()
    loadPolyfill()
    const i18n = await createI18n(locale)
    for (const [namespace, messages] of Object.entries(resources[locale])) {
      for (const key of keys(messages as Messages)) {
        const raw = i18n.getResource(locale, namespace, key) as string
        const text = i18n.t(`${namespace}:${key}`, sampleValues(raw))
        expect({ key, text }).toEqual({
          key,
          text: expect.not.stringMatching(/[{}]/),
        })
      }
    }
  },
)
