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
import { useMutation } from '@tanstack/react-query'
import { ConflictError, maxInventoryQuantity } from '@promethee/api-client'
import type { ProjectMaterial } from '@promethee/api-client'
import { QueryState } from '../../components/QueryState'
import { useFullScreenDialog } from '../../components/useFullScreenDialog'
import {
  plannedQuantity,
  useMaterials,
  useRefreshMaterials,
} from './useMaterials'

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
  const refresh = useRefreshMaterials(userId, projectId)
  const [line, setLine] = useState(initial)
  const [amount, setAmount] = useState(String(initial.quantity))
  const [note, setNote] = useState(initial.note ?? '')
  const value = plannedQuantity(amount, maxInventoryQuantity)
  const save = useMutation({
    mutationFn: () =>
      client.updateProjectMaterial(projectId, line.id, {
        version: line.version,
        quantity: value!,
        note,
      }),
    onSuccess: onSaved,
    onError(error) {
      if (!(error instanceof ConflictError)) return
      // The client checked it against the conflict schema of the route.
      const current = error.current as ProjectMaterial
      setLine(current)
      setAmount(String(current.quantity))
      setNote(current.note ?? '')
    },
    onSettled: refresh,
  })
  const conflict = save.error instanceof ConflictError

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
            {conflict && (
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
              label={t('note')}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <QueryState
              error={conflict ? null : save.error}
              fetching={save.isPending}
              retry={() => save.mutate()}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('cancel')}</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!value || save.isPending}
          >
            {t(save.isPending ? 'saving' : 'save')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
