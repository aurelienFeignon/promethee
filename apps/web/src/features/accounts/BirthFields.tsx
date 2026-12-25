import { Stack } from '@mui/material'
import type { UseFormRegister } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { childAgeRange } from '@promethee/api-client'
import { NativeSelectField } from '../../components/NativeSelectField'

export type BirthValues = { year: string; month: string }

/**
 * Years holding at least one birth month of a child age accepted by the
 * API, youngest first. A child born in December of the year
 * `max + 1` years ago is still 17 until December.
 */
export function birthYears(now = new Date()) {
  const year = now.getUTCFullYear()
  const beforeDecember = now.getUTCMonth() < 11 ? 1 : 0
  return Array.from(
    { length: childAgeRange.max - childAgeRange.min + 1 + beforeDecember },
    (_, index) => year - childAgeRange.min - index,
  )
}

/** Birth year and month, the only birth data the workshop keeps. */
export function BirthFields<T extends BirthValues>({
  register,
  idPrefix = 'birth',
}: {
  register: UseFormRegister<T>
  idPrefix?: string
}) {
  const { t, i18n } = useTranslation('accounts')
  const monthName = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    month: 'long',
    timeZone: 'UTC',
  })
  const { ref: yearRef, ...year } = register(
    'year' as Parameters<UseFormRegister<T>>[0],
  )
  const { ref: monthRef, ...month } = register(
    'month' as Parameters<UseFormRegister<T>>[0],
  )
  return (
    <Stack direction="row" spacing={2}>
      <NativeSelectField
        {...year}
        inputRef={yearRef}
        id={`${idPrefix}-year`}
        label={t('birthYear')}
        required
        sx={{ flex: 1 }}
      >
        <option value="" />
        {birthYears().map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </NativeSelectField>
      <NativeSelectField
        {...month}
        inputRef={monthRef}
        id={`${idPrefix}-month`}
        label={t('birthMonth')}
        required
        sx={{ flex: 1 }}
      >
        <option value="" />
        {Array.from({ length: 12 }, (_, index) => (
          <option key={index} value={index + 1}>
            {monthName.format(new Date(Date.UTC(2000, index, 1)))}
          </option>
        ))}
      </NativeSelectField>
    </Stack>
  )
}
