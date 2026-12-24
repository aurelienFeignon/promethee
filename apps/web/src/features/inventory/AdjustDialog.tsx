import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import {
  adjustmentReasons,
  maxAdjustmentNoteLength,
  maxInventoryQuantity,
  parseWholeNumber,
} from '@promethee/api-client'
import type { AdjustmentReason, InventoryItem } from '@promethee/api-client'
import { NativeSelectField } from '../../components/NativeSelectField'
import { QueryState } from '../../components/QueryState'
import { useFullScreenDialog } from '../../components/useFullScreenDialog'
import { useInventory, useInventoryWrite } from './useInventory'

type Direction = 'add' | 'remove'
const defaultReason = { add: 'PURCHASE', remove: 'USE' } as const

/**
 * Adds or removes a quantity with a reason. The adjustment carries the
 * version shown; when another profile adjusted first, the dialog shows the
 * newer stock and keeps the entry, which the person confirms again.
 */
export function AdjustDialog({
  userId,
  item: initial,
  onClose,
  onAdjusted,
}: {
  userId: string
  item: InventoryItem
  onClose: () => void
  onAdjusted: (item: InventoryItem) => void
}) {
  const { t, client, quantity } = useInventory()
  const fullScreen = useFullScreenDialog()
  const [direction, setDirection] = useState<Direction>('add')
  const [reason, setReason] = useState<AdjustmentReason>(defaultReason.add)
  const [amount, setAmount] = useState('1')
  const [note, setNote] = useState('')
  const value = parseWholeNumber(amount, 1, maxInventoryQuantity)
  const invalidAmount = value === null
  const delta = (direction === 'add' ? 1 : -1) * (value ?? 0)
  const write = useInventoryWrite<{ item: InventoryItem }>({
    userId,
    write: () =>
      client.adjustInventoryItem(item.id, {
        version: item.version,
        delta,
        reason,
        note,
      }),
    onSuccess: ({ item: adjusted }) => onAdjusted(adjusted),
  })
  // The newer state after a conflict: the entry stays, the preview follows.
  const item: InventoryItem = write.current ?? initial
  const adjust = write.mutation
  const result = item.quantity + delta
  const belowZero = !invalidAmount && result < 0

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      fullScreen={fullScreen}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (invalidAmount || belowZero || adjust.isPending) return
          adjust.mutate()
        }}
      >
        <DialogTitle sx={{ overflowWrap: 'anywhere' }}>
          {t('adjustTitle', { name: item.name })}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={4}>
            {write.conflict && (
              <Alert severity="warning" role="alert">
                {t('adjustConflict', {
                  quantity: quantity(item.unit, item.quantity),
                })}
              </Alert>
            )}
            <Typography>
              {t('inStock', { quantity: quantity(item.unit, item.quantity) })}
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              aria-label={t('direction')}
              value={direction}
              onChange={(_event, next: Direction | null) => {
                if (!next) return
                setDirection(next)
                setReason(defaultReason[next])
              }}
            >
              <ToggleButton value="add" sx={{ minHeight: 48 }}>
                + {t('add')}
              </ToggleButton>
              <ToggleButton value="remove" sx={{ minHeight: 48 }}>
                − {t('remove')}
              </ToggleButton>
            </ToggleButtonGroup>
            <TextField
              label={t('amount')}
              value={amount}
              required
              autoFocus
              onChange={(event) => setAmount(event.target.value.trim())}
              error={invalidAmount || belowZero}
              helperText={
                invalidAmount
                  ? t('invalidNumber', { max: maxInventoryQuantity })
                  : belowZero
                    ? t('belowZero', {
                        quantity: quantity(item.unit, item.quantity),
                      })
                    : t('newQuantity', {
                        quantity: quantity(item.unit, result),
                      })
              }
              slotProps={{
                htmlInput: { inputMode: 'numeric' },
                formHelperText: { role: 'status' },
              }}
            />
            <NativeSelectField
              label={t('reason')}
              value={reason}
              onChange={(event) => {
                const next = adjustmentReasons.find(
                  (option) => option === event.target.value,
                )
                if (next) setReason(next)
              }}
            >
              {adjustmentReasons.map((option) => (
                <option key={option} value={option}>
                  {t(`reason${option}`)}
                </option>
              ))}
            </NativeSelectField>
            <TextField
              label={t('common:note')}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              slotProps={{ htmlInput: { maxLength: maxAdjustmentNoteLength } }}
            />
            <QueryState
              error={write.error}
              fetching={adjust.isPending}
              retry={() => adjust.mutate()}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('common:cancel')}</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={invalidAmount || belowZero || adjust.isPending}
          >
            {t(adjust.isPending ? 'adjusting' : 'confirmAdjust')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
