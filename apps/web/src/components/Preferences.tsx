import { useEffect, useId } from 'react'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useColorScheme } from '@mui/material/styles'
import { designTokens } from '@promethee/design-tokens'
import { locales, resolveLocale } from '@promethee/i18n'
import { useTranslation } from 'react-i18next'

export const languageStorageKey = 'promethee-language'
const themeModes = ['light', 'dark', 'system'] as const

export function Preferences({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation('navigation')
  const { mode, setMode } = useColorScheme()
  const language = resolveLocale(i18n.resolvedLanguage)
  const languageId = useId()
  const themeId = useId()

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = i18n.dir(language)
  }, [language, i18n])

  return (
    <Stack
      direction={{ xs: 'column', sm: compact ? 'column' : 'row' }}
      spacing={3}
    >
      <TextField
        id={languageId}
        select
        label={t('language')}
        value={language}
        slotProps={{
          select: { native: true },
          input: { sx: { minHeight: designTokens.touchSize } },
        }}
        onChange={(event) => {
          const next = resolveLocale(event.target.value)
          localStorage.setItem(languageStorageKey, next)
          void i18n.changeLanguage(next)
        }}
      >
        {locales.map((locale) => (
          <option key={locale} value={locale}>
            {t(locale === 'fr' ? 'french' : 'english')}
          </option>
        ))}
      </TextField>
      <TextField
        id={themeId}
        select
        label={t('theme')}
        value={mode ?? 'system'}
        slotProps={{
          select: { native: true },
          input: { sx: { minHeight: designTokens.touchSize } },
        }}
        onChange={(event) => {
          const next = themeModes.find((value) => value === event.target.value)
          if (next) setMode(next)
        }}
      >
        {themeModes.map((value) => (
          <option key={value} value={value}>
            {t(value)}
          </option>
        ))}
      </TextField>
    </Stack>
  )
}
