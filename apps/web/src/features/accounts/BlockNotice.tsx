import { Button, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { Child } from '@promethee/api-client'

/**
 * A right revoked by a parent: who revoked it and, for my own revocation,
 * the button that lifts it. Only the parent who revoked it may lift it.
 */
export function BlockNotice({
  block,
  busy,
  onLift,
}: {
  block: Child['blocks'][number]
  busy: boolean
  onLift: () => void
}) {
  const { t } = useTranslation('accounts')
  return (
    <Stack
      direction="row"
      spacing={2}
      useFlexGap
      sx={{ alignItems: 'center', flexWrap: 'wrap' }}
    >
      <Typography variant="body2" color="warning.main">
        {block.mine ? t('blockedByMe') : t('blockedBy', { name: block.by })}
      </Typography>
      {block.mine && (
        <Button size="small" disabled={busy} onClick={onLift}>
          {t('liftBlock')}
        </Button>
      )}
    </Stack>
  )
}
