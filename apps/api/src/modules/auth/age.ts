import { childAgeRange } from '@promethee/contracts'
import type { BirthMonth } from '@promethee/database'

/**
 * Age in whole years at `now`. Only the birth month is known, so the birthday
 * counts from the first day of that month, in UTC.
 */
export function ageAt({ year, month }: BirthMonth, now: Date) {
  return now.getUTCFullYear() - year - (now.getUTCMonth() + 1 < month ? 1 : 0)
}

/** Age of an account, or null when its birth month is unknown. */
export function accountAge(
  account: { birthYear: number | null; birthMonth: number | null },
  now: Date,
) {
  const { birthYear: year, birthMonth: month } = account
  return year === null || month === null ? null : ageAt({ year, month }, now)
}

/** The birth month gives a child age (ADR 0003) at `now`. */
export function isChildBirth(birth: BirthMonth, now: Date) {
  const age = ageAt(birth, now)
  return age >= childAgeRange.min && age <= childAgeRange.max
}

/** Parses a `YYYY-MM` birth month giving a child age at `now`. */
export function parseBirthMonth(value: string, now: Date): BirthMonth | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value)
  if (!match) return null
  const birth = { year: Number(match[1]), month: Number(match[2]) }
  return isChildBirth(birth, now) ? birth : null
}

/** CLI message for a birth month refused by `parseBirthMonth`. */
export const invalidBirthMonthMessage = `Birth month must be a past YYYY-MM giving an age from ${childAgeRange.min} to ${childAgeRange.max}.\n`
