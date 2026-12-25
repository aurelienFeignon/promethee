import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHarness } from '../../test/harness'
import { ageAt, autonomyAllowed, effectiveMode, parseBirthMonth } from './age'

afterEach(() => {
  vi.useRealTimers()
})

describe('ageAt', () => {
  it('counts the birthday from the first day of the birth month (UTC)', () => {
    const birth = { year: 2015, month: 6 }
    expect(ageAt(birth, new Date('2026-05-31T23:59:59.999Z'))).toBe(10)
    expect(ageAt(birth, new Date('2026-06-01T00:00:00.000Z'))).toBe(11)
    expect(ageAt(birth, new Date('2026-12-31T23:59:59.999Z'))).toBe(11)
    expect(ageAt({ year: 2015, month: 1 }, new Date('2026-01-01Z'))).toBe(11)
    expect(ageAt({ year: 2015, month: 12 }, new Date('2026-11-30Z'))).toBe(10)
  })
})

describe('autonomyAllowed', () => {
  it('counts 9 years from the month after the birth month, by prudence', () => {
    const birth = { year: 2017, month: 6 }
    expect(autonomyAllowed(birth, new Date('2026-06-30T23:59:59Z'))).toBe(false)
    expect(autonomyAllowed(birth, new Date('2026-07-01T00:00:00Z'))).toBe(true)
    // Born in December: from the January after the ninth birthday.
    const december = { year: 2016, month: 12 }
    expect(autonomyAllowed(december, new Date('2025-12-31Z'))).toBe(false)
    expect(autonomyAllowed(december, new Date('2026-01-01Z'))).toBe(true)
    expect(autonomyAllowed(null, new Date())).toBe(false)
  })

  it('makes a stored AUTONOMOUS work WITH_ADULT before then', () => {
    const now = new Date('2026-06-15Z')
    const eight = { year: 2018, month: 1 }
    expect(effectiveMode('AUTONOMOUS', eight, now)).toBe('WITH_ADULT')
    expect(effectiveMode('AUTONOMOUS', null, now)).toBe('WITH_ADULT')
    expect(effectiveMode('AUTONOMOUS', { year: 2016, month: 1 }, now)).toBe(
      'AUTONOMOUS',
    )
    expect(effectiveMode('WITH_ADULT', { year: 2016, month: 1 }, now)).toBe(
      'WITH_ADULT',
    )
  })
})

describe('parseBirthMonth', () => {
  const now = new Date('2026-12-23T12:00:00Z')

  it('accepts a child age from 3 to 17', () => {
    expect(parseBirthMonth('2015-06', now)).toEqual({ year: 2015, month: 6 })
    expect(parseBirthMonth('2023-12', now)).toEqual({ year: 2023, month: 12 })
    expect(parseBirthMonth('2009-01', now)).toEqual({ year: 2009, month: 1 })
  })

  it.each([
    ['a day', '2015-06-12'],
    ['a month 13', '2015-13'],
    ['a month 0', '2015-00'],
    ['a single-digit month', '2015-6'],
    ['a future month', '2027-01'],
    ['an age under 3', '2024-01'],
    ['an age of 18', '2008-12'],
    ['an age over 18', '2007-12'],
    ['text', 'none'],
  ])('rejects %s', (_name, value) => {
    expect(parseBirthMonth(value, now)).toBeNull()
  })
})

describe('GET /me', () => {
  it('computes the age at request time without exposing the birth month', async () => {
    const harness = await createHarness(() => ({}))
    try {
      const learner = await harness.signIn('CHILD')
      await harness.database.auth.setBirthMonth(learner.username, {
        year: 2015,
        month: 6,
      })
      const admin = await harness.signIn('PARENT')
      const me = (cookie: string) =>
        harness.app.inject({ url: '/api/v1/me', headers: { cookie } })

      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-05-31T23:59:59Z'))
      const before = await me(learner.cookie)
      expect(before.json()).toEqual({
        id: learner.id,
        username: learner.username,
        displayName: 'Test Learner',
        role: 'CHILD',
        status: 'ACTIVE',
        operator: false,
        age: 10,
        privileges: expect.arrayContaining(['courses.read']),
      })
      expect(before.body).not.toMatch(/birth|2015/)
      vi.setSystemTime(new Date('2026-06-01T00:00:00Z'))
      expect((await me(learner.cookie)).json()).toMatchObject({ age: 11 })

      expect((await me(admin.cookie)).json()).toMatchObject({ age: null })
      const users = await harness.app.inject({
        url: '/api/v1/users',
        headers: { cookie: admin.cookie },
      })
      expect(users.body).not.toMatch(/birth/)
      expect(
        users
          .json<{ id: string; age: number | null }[]>()
          .map(({ id, age }) => ({
            id,
            age,
          })),
      ).toEqual(
        expect.arrayContaining([
          { id: learner.id, age: 11 },
          { id: admin.id, age: null },
        ]),
      )
    } finally {
      vi.useRealTimers()
      await harness.close()
    }
  })
})
