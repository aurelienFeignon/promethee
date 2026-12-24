import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Stack,
  Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { ConflictError, InsufficientStockError } from '@promethee/api-client'
import type {
  BillOfMaterials,
  MaterialShortage,
  ProjectMaterial,
} from '@promethee/api-client'
import { QueryState } from '../../components/QueryState'
import { useFullScreenDialog } from '../../components/useFullScreenDialog'
import { useMaterials, useRefreshMaterials } from './useMaterials'

/** Lines the stock covers: the only ones offered for use. */
const coverable = (
  lines: ProjectMaterial[],
  blocked: ReadonlyMap<string, number>,
) => lines.filter(({ id, status }) => status !== 'short' && !blocked.has(id))

/**
 * Uses the planned quantity of the ticked lines, all or nothing. The
 * request carries the versions shown: when the bill or a stock changed
 * meanwhile, the dialog shows the current quantities and keeps the choices
 * still possible, which the person confirms again. A line the stock no
 * longer covers stays out, with the detail the API returned.
 */
export function ConsumeDialog({
  userId,
  projectId,
  projectTitle,
  lines: initial,
  onClose,
  onConsumed,
}: {
  userId: string
  projectId: string
  projectTitle: string
  lines: ProjectMaterial[]
  onClose: () => void
  onConsumed: (count: number) => void
}) {
  const { t, client, quantity } = useMaterials()
  const fullScreen = useFullScreenDialog()
  const refresh = useRefreshMaterials(userId, projectId)
  const [lines, setLines] = useState(initial)
  // Lines refused for lack of stock, with what they lack, until the
  // current bill is read again.
  const [blocked, setBlocked] = useState<ReadonlyMap<string, number>>(new Map())
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(coverable(initial, blocked).map(({ id }) => id)),
  )
  const [refused, setRefused] = useState<MaterialShortage[]>([])
  const chosen = coverable(lines, blocked).filter(({ id }) => selected.has(id))
  const consumption = useMutation({
    mutationFn: () =>
      client.consumeProjectMaterials(projectId, {
        materials: chosen.map(({ id, version, item }) => ({
          id,
          version,
          itemVersion: item.version,
        })),
      }),
    onMutate: () => setRefused([]),
    onSuccess: () => onConsumed(chosen.length),
    onError(error) {
      if (error instanceof ConflictError) {
        // The client checked it against the conflict schema of the route.
        const { entries } = error.current as BillOfMaterials
        setLines(entries)
        setBlocked(new Map())
        const still = new Set(coverable(entries, new Map()).map(({ id }) => id))
        setSelected(
          (previous) => new Set([...previous].filter((id) => still.has(id))),
        )
      } else if (error instanceof InsufficientStockError) {
        setRefused(error.shortages)
        const missing = new Map(
          error.shortages.map(({ materialId, shortage }) => [
            materialId,
            shortage,
          ]),
        )
        setBlocked((previous) => new Map([...previous, ...missing]))
        setSelected(
          (previous) => new Set([...previous].filter((id) => !missing.has(id))),
        )
      }
    },
    onSettled: refresh,
  })
  const conflict = consumption.error instanceof ConflictError
  const handled =
    conflict || consumption.error instanceof InsufficientStockError
  const toggle = (id: string, checked: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      // The section places the focus: on success, its heading.
      disableRestoreFocus
    >
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>
        {t('consumeTitle', { project: projectTitle })}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          <DialogContentText>{t('consumeIntro')}</DialogContentText>
          {conflict && (
            <Alert severity="warning" role="alert">
              {t('consumeConflict')}
            </Alert>
          )}
          {refused.length > 0 && (
            <Alert severity="warning" role="alert">
              <Typography>
                {t('consumeRefused', { count: refused.length })}
              </Typography>
              <Box component="ul" sx={{ m: 0, pl: 3 }}>
                {refused.map((shortage) => (
                  <li key={shortage.materialId}>
                    {t('refusedLine', {
                      name: shortage.name,
                      available: quantity(shortage.unit, shortage.available),
                      required: quantity(shortage.unit, shortage.required),
                    })}
                  </li>
                ))}
              </Box>
            </Alert>
          )}
          <Box component="fieldset" sx={{ border: 0, m: 0, p: 0 }}>
            <Typography component="legend" sx={{ fontWeight: 600, mb: 1 }}>
              {t('consumeChoices')}
            </Typography>
            <Stack spacing={1}>
              {lines.map((line) => {
                const { item } = line
                const shortage =
                  line.status === 'short' ? line.shortage : blocked.get(line.id)
                const available = shortage === undefined
                return (
                  <FormControlLabel
                    key={line.id}
                    sx={{ alignItems: 'flex-start', minHeight: 48, mr: 0 }}
                    disabled={!available}
                    control={
                      <Checkbox
                        checked={available && selected.has(line.id)}
                        onChange={(event) =>
                          toggle(line.id, event.target.checked)
                        }
                      />
                    }
                    label={
                      <Box sx={{ pt: 1.25, overflowWrap: 'anywhere' }}>
                        <Typography>
                          {t('consumeLine', {
                            name: item.name,
                            quantity: quantity(item.unit, line.quantity),
                          })}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {available
                            ? t('consumeStock', {
                                before: quantity(item.unit, item.quantity),
                                after: quantity(
                                  item.unit,
                                  item.quantity - line.quantity,
                                ),
                              })
                            : t('consumeShort', {
                                quantity: quantity(item.unit, shortage),
                              })}
                        </Typography>
                      </Box>
                    }
                  />
                )
              })}
            </Stack>
          </Box>
          <Typography role="status" sx={{ fontWeight: 600 }}>
            {t('consumeSummary', { count: chosen.length })}
          </Typography>
          <QueryState
            error={handled ? null : consumption.error}
            fetching={consumption.isPending}
            retry={() => consumption.mutate()}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('cancel')}</Button>
        <Button
          variant="contained"
          disabled={chosen.length === 0 || consumption.isPending}
          onClick={() => consumption.mutate()}
        >
          {t(consumption.isPending ? 'consuming' : 'confirmConsume')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
