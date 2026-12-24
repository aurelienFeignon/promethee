import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@promethee/api-client'

/** Loading, error and retry of a query; without `loading`, the error only. */
export function QueryState({
  loading = false,
  loadingText,
  error,
  retry,
  fetching,
}: {
  loading?: boolean
  loadingText?: string
  error: unknown
  retry: () => void
  fetching: boolean
}) {
  const { t } = useTranslation(['common', 'errors'])
  if (loading)
    return (
      <Stack
        direction="row"
        spacing={2}
        sx={{ alignItems: 'center' }}
        role="status"
      >
        <CircularProgress size={18} aria-hidden="true" />
        <span>{loadingText}</span>
      </Stack>
    )
  if (!error) return null
  const code = error instanceof ApiError ? error.code : 'INTERNAL_ERROR'
  const params = error instanceof ApiError ? error.params : undefined
  return (
    <Stack spacing={2}>
      <Alert severity="error">{t(`errors:${code}`, { ...params })}</Alert>
      <Button onClick={retry} disabled={fetching}>
        {t('common:retry')}
      </Button>
    </Stack>
  )
}
