import { useEffect, useId, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import { useQuery } from '@tanstack/react-query'
import { ApiError, createApiClient } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { locales, resolveLocale } from '@promethee/i18n'
import { useTranslation } from 'react-i18next'

export const languageStorageKey = 'promethee-language'
const themeModes = ['light', 'dark', 'system'] as const

export function Preferences() {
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
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3}>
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

export default function App({ profile }: { profile?: ReactNode }) {
  const { t, i18n } = useTranslation(['common', 'dashboard', 'errors'])
  const language = resolveLocale(i18n.resolvedLanguage)
  const info = useQuery({
    queryKey: ['info', language],
    queryFn: ({ signal }) =>
      createApiClient({ getLanguage: () => language }).getInfo(signal),
    retry: false,
  })
  const errorCode =
    info.error instanceof ApiError ? info.error.code : 'INTERNAL_ERROR'

  useEffect(() => {
    document.title = t('common:brand')
  }, [t])

  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 8, md: 16 } }}>
      <Stack spacing={8}>
        <Box>
          <Typography component="h1" variant="h1">
            {t('common:brand')}
          </Typography>
          <Typography color="text.secondary">{t('common:tagline')}</Typography>
        </Box>
        <Preferences />
        {profile}
        <Paper
          component="section"
          aria-labelledby="api-status"
          variant="outlined"
          sx={{
            p: { xs: 4, sm: 6 },
            borderRadius: `${designTokens.radius.card}px`,
          }}
        >
          <Stack spacing={3}>
            <Typography id="api-status" component="h2" variant="h6">
              {t('dashboard:status')}
            </Typography>
            {info.isPending && (
              <Stack
                direction="row"
                spacing={2}
                sx={{ alignItems: 'center' }}
                role="status"
              >
                <CircularProgress size={18} aria-hidden="true" />
                <span>{t('dashboard:loading')}</span>
              </Stack>
            )}
            {info.isError && (
              <>
                <Alert severity="error">{t(`errors:${errorCode}`)}</Alert>
                <Button
                  onClick={() => void info.refetch()}
                  disabled={info.isFetching}
                  sx={{ minHeight: designTokens.touchSize }}
                >
                  {t('common:retry')}
                </Button>
              </>
            )}
            {info.isSuccess && (
              <Alert severity="success" role="status">
                {t('dashboard:connected', {
                  name: info.data.name,
                  version: info.data.apiVersion,
                })}
              </Alert>
            )}
          </Stack>
        </Paper>
      </Stack>
    </Container>
  )
}
