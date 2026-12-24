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
} from '@mui/material'
import {
  maxInventoryQuantity,
  maxMaterialNoteLength,
  parseWholeNumber,
} from '@promethee/api-client'
import type { ProjectMaterial } from '@promethee/api-client'
import { QueryState } from '../../components/QueryState'
import { useFullScreenDialog } from '../../components/useFullScreenDialog'
import { useVersionedWrite } from '../../components/useVersionedWrite'
import { useBillCache, useMaterials } from './useMaterials'

/**
 * Changes the planned quantity and the note of a line. The write carries
 * the version shown; when another profile saved first, the form shows the
 * newer values and the person makes the change again.
 */
export function EditMaterialDialog({
  userId,
  projectId,
  line: initial,
  onClose,
  onSaved,
}: {
  userId: string
  projectId: string
  line: ProjectMaterial
  onClose: () => void
  onSaved: (line: ProjectMaterial) => void
}) {
  const { t, client, quantity } = useMaterials()
  const fullScreen = useFullScreenDialog()
  const cache = useBillCache(userId, projectId)
  const [amount, setAmount] = useState(String(initial.quantity))
  const [note, setNote] = useState(initial.note ?? '')
  const value = parseWholeNumber(amount, 1, maxInventoryQuantity)
  const write = useVersionedWrite<ProjectMaterial, void, ProjectMaterial>({
    write: () =>
      client.updateProjectMaterial(projectId, line.id, {
        version: line.version,
        quantity: value!,
        note,
      }),
    onSuccess(saved) {
      cache.put(saved)
      onSaved(saved)
    },
    // The form shows the newer values: the person makes the change again.
    onConflict(current) {
      setAmount(String(current.quantity))
      setNote(current.note ?? '')
    },
    onSettled: cache.settle,
  })
  // The line edited, or its newer state after a conflict.
  const line: ProjectMaterial = write.current ?? initial
  const save = write.mutation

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
          if (value && !save.isPending) save.mutate()
        }}
      >
        <DialogTitle sx={{ overflowWrap: 'anywhere' }}>
          {t('editTitle', { name: line.item.name })}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={4}>
            {write.conflict && (
              <Alert severity="warning" role="alert">
                {t('editConflict')}
              </Alert>
            )}
            <TextField
              label={t('quantity')}
              value={amount}
              required
              autoFocus
              onChange={(event) => setAmount(event.target.value.trim())}
              error={!value}
              helperText={
                value
                  ? t('inStock', {
                      quantity: quantity(line.item.unit, line.item.quantity),
                    })
                  : t('invalidQuantity', { max: maxInventoryQuantity })
              }
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            />
            <TextField
              label={t('common:note')}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              slotProps={{ htmlInput: { maxLength: maxMaterialNoteLength } }}
            />
            <QueryState
              error={write.error}
              fetching={save.isPending}
              retry={() => save.mutate()}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('common:cancel')}</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!value || save.isPending}
          >
            {t(save.isPending ? 'common:saving' : 'common:save')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
