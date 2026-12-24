import { useMemo, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import { useFullScreenDialog } from '../../components/useFullScreenDialog'
import { useQuery } from '@tanstack/react-query'
import type { InventoryItem } from '@promethee/api-client'
import { PageControls } from '../../components/PageControls'
import { QueryState } from '../../components/QueryState'
import { raisedSx } from '../../theme'
import { inventoryKey, useInventory } from './useInventory'

/** Journal of an item, newest first, as a plain list. */
export function HistoryDialog({
  userId,
  item,
  onClose,
}: {
  userId: string
  item: InventoryItem
  onClose: () => void
}) {
  const { t, client, quantity, language } = useInventory()
  const fullScreen = useFullScreenDialog()
  const [page, setPage] = useState(1)
  const history = useQuery({
    queryKey: [...inventoryKey(userId), 'history', item.id, page],
    queryFn: ({ signal }) =>
      client.listInventoryAdjustments(item.id, page, signal),
  })
  const dates = useMemo(
    () =>
      new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [language],
  )
  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
    >
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>
        {t('historyTitle', { name: item.name })}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          <QueryState
            loading={history.isPending}
            loadingText={t('loadingHistory')}
            error={history.error}
            fetching={history.isFetching}
            retry={() => void history.refetch()}
          />
          {history.data?.entries.length === 0 && (
            <Typography color="text.secondary">{t('historyEmpty')}</Typography>
          )}
          {Boolean(history.data?.entries.length) && (
            <Stack
              component="ol"
              spacing={2}
              sx={{ listStyle: 'none', p: 0, m: 0 }}
            >
              {history.data?.entries.map((entry) => (
                <Box
                  component="li"
                  key={entry.id}
                  sx={{ ...raisedSx, p: 3, overflowWrap: 'anywhere' }}
                >
                  <Typography sx={{ fontWeight: 600 }}>
                    {t('historyChange', {
                      change: quantity(item.unit, entry.delta, true),
                      reason: t(`reason${entry.reason}`),
                    })}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('historyAfter', {
                      quantity: quantity(item.unit, entry.quantityAfter),
                    })}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('historyBy', {
                      name: entry.author ?? t('deletedProfile'),
                      date: dates.format(new Date(entry.createdAt)),
                    })}
                  </Typography>
                  {entry.note && (
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {entry.note}
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
          )}
          <PageControls
            page={page}
            hasMore={history.data?.hasMore ?? false}
            onPageChange={setPage}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common:close')}</Button>
      </DialogActions>
    </Dialog>
  )
}
