import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { errorCode } from '@promethee/api-client'
import { useApiClient } from '../../api'

/**
 * The adult's password again, valid 10 minutes on the API, before opening
 * a privilege or saving a provider key. A cancel forgets the attempt: a
 * late answer to it unlocks nothing.
 */
export function ReconfirmDialog({
  open,
  id,
  help,
  onCancel,
  onConfirmed,
}: {
  open: boolean
  /** Identifier of the password field. */
  id: string
  help: string
  onCancel: () => void
  onConfirmed: () => void
}) {
  const { t } = useTranslation(['accounts', 'errors'])
  const client = useApiClient()
  const [password, setPassword] = useState('')
  const attempt = useRef<object | null>(null)
  const reconfirm = useMutation({
    mutationFn: async (current: object) => {
      await client.reconfirm(password)
      return current
    },
    onSuccess: (current) => {
      if (attempt.current !== current) return
      attempt.current = null
      setPassword('')
      onConfirmed()
    },
  })
  const cancel = () => {
    attempt.current = null
    reconfirm.reset()
    setPassword('')
    onCancel()
  }

  return (
    <Dialog open={open} onClose={cancel} fullWidth maxWidth="xs">
      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault()
          const current = {}
          attempt.current = current
          reconfirm.mutate(current)
        }}
      >
        <DialogTitle>{t('reconfirmTitle')}</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            <Typography>{help}</Typography>
            {reconfirm.isError && (
              <Alert severity="error">
                {t(`errors:${errorCode(reconfirm.error)}`)}
              </Alert>
            )}
            <TextField
              id={id}
              type="password"
              label={t('newPassword')}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 256 } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancel}>{t('cancel')}</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={reconfirm.isPending}
          >
            {t('reconfirm')}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
