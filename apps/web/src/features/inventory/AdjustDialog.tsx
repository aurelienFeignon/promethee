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
  useMediaQuery,
} from '@mui/material'
import type { Theme } from '@mui/material/styles'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  InventoryConflictError,
  adjustmentReasons,
  maxInventoryQuantity,
} from '@promethee/api-client'
import type { AdjustmentReason, InventoryItem } from '@promethee/api-client'
import { NativeSelectField } from '../../components/NativeSelectField'
import { QueryState } from '../../components/QueryState'
import { inventoryKey, useInventory } from './useInventory'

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
  const queryClient = useQueryClient()
  const fullScreen = useMediaQuery((theme: Theme) =>
    theme.breakpoints.down('sm'),
  )
  const [item, setItem] = useState(initial)
  const [conflict, setConflict] = useState(false)
  const [direction, setDirection] = useState<Direction>('add')
  const [reason, setReason] = useState<AdjustmentReason>('PURCHASE')
  const [amount, setAmount] = useState('1')
  const [note, setNote] = useState('')
  const value = /^\d+$/.test(amount) ? Number(amount) : 0
  const delta = direction === 'add' ? value : -value
  const result = item.quantity + delta
  const invalidAmount = value < 1 || value > maxInventoryQuantity
  const belowZero = !invalidAmount && result < 0
  const adjust = useMutation({
    mutationFn: () =>
      client.adjustInventoryItem(item.id, {
        version: item.version,
        delta,
        reason,
        note,
      }),
    onSuccess({ item: adjusted }) {
      void queryClient.invalidateQueries({ queryKey: inventoryKey(userId) })
      onAdjusted(adjusted)
    },
    onError(error) {
      if (!(error instanceof InventoryConflictError)) return
      setItem(error.current)
      setConflict(true)
      void queryClient.invalidateQueries({ queryKey: inventoryKey(userId) })
    },
  })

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
          setConflict(false)
          adjust.mutate()
        }}
      >
        <DialogTitle sx={{ overflowWrap: 'anywhere' }}>
          {t('adjustTitle', { name: item.name })}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={4}>
            {conflict && (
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
              label={t('note')}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <QueryState
              error={
                adjust.error instanceof InventoryConflictError
                  ? null
                  : adjust.error
              }
              fetching={adjust.isPending}
              retry={() => adjust.mutate()}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('cancel')}</Button>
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
