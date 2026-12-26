import { assistantAutonomyAge, childAgeRange } from '@promethee/contracts'
import type { BirthMonth } from '@promethee/database'

/**
 * Age in whole years at `now`. Only the birth month is known, so the birthday
 * counts from the first day of that month, in UTC.
 */
export function ageAt({ year, month }: BirthMonth, now: Date) {
  return now.getUTCFullYear() - year - (now.getUTCMonth() + 1 < month ? 1 : 0)
}

/**
 * A child of unknown age, or younger than `minAge` at `now`: the gate of
 * the templates (T7) and of the check of a diagram (T9). Never an adult.
 */
export const tooYoung = (
  { role, birth }: { role: string; birth: BirthMonth | null },
  minAge: number,
  now = new Date(),
) => role === 'CHILD' && (birth === null || ageAt(birth, now) < minAge)

/** Age of an account, or null when its birth month is unknown. */
export function accountAge(account: StoredBirth, now: Date) {
  const birth = birthOf(account)
  return birth && ageAt(birth, now)
}

/** The birth month as an account stores it, in two nullable columns. */
type StoredBirth = { birthYear: number | null; birthMonth: number | null }

/** The birth month of an account, null when unknown. */
export const birthOf = ({
  birthYear: year,
  birthMonth: month,
}: StoredBirth): BirthMonth | null =>
  year === null || month === null ? null : { year, month }

/**
 * A child may use the assistant on its own from `assistantAutonomyAge`
 * (ADR 0006, T5, A3); never when its birth month is unknown. By prudence,
 * the age counts from the month after the birth month: the day is not
 * known.
 */
export const autonomyAllowed = (birth: BirthMonth | null, now: Date) =>
  birth !== null &&
  ageAt(
    birth.month === 12
      ? { year: birth.year + 1, month: 1 }
      : { year: birth.year, month: birth.month + 1 },
    now,
  ) >= assistantAutonomyAge

/**
 * The mode a child's assistant works in now: AUTONOMOUS stored before 9,
 * or before a correction of the birth month, is WITH_ADULT (A3).
 */
export const effectiveMode = <Mode extends string>(
  mode: Mode,
  birth: BirthMonth | null,
  now: Date,
): Mode | 'WITH_ADULT' =>
  mode === 'AUTONOMOUS' && !autonomyAllowed(birth, now) ? 'WITH_ADULT' : mode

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
