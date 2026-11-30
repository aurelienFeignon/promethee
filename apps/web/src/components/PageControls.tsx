import { Button, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

export function PageControls({
  page,
  hasMore,
  onPageChange,
}: {
  page: number
  hasMore: boolean
  onPageChange: (page: number) => void
}) {
  const { t } = useTranslation('common')
  if (page === 1 && !hasMore) return null
  return (
    <Stack
      direction="row"
      spacing={2}
      useFlexGap
      sx={{ alignItems: 'center', flexWrap: 'wrap' }}
    >
      <Button onClick={() => onPageChange(page - 1)} disabled={page === 1}>
        {t('previousPage')}
      </Button>
      <Typography role="status">{t('currentPage', { page })}</Typography>
      <Button onClick={() => onPageChange(page + 1)} disabled={!hasMore}>
        {t('nextPage')}
      </Button>
    </Stack>
  )
}
