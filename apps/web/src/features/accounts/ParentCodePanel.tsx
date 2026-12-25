import { useState } from 'react'
import { Alert, Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  errorCode,
  parentCodeKey,
  maxParentCodeInput,
  parentCodeSchema,
} from '@promethee/api-client'
import { useApiClient } from '../../api'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { ReconfirmDialog } from './ReconfirmDialog'

/**
 * The adult's parent code (ADR 0003, T5): typed on the child's device to
 * start a WITH_ADULT session. Only whether it is set is ever read back.
 */
export function ParentCodePanel({ userId }: { userId: string }) {
  const { t } = useTranslation(['accounts', 'errors'])
  const client = useApiClient()
  const queryClient = useQueryClient()
  const state = useQuery({
    queryKey: parentCodeKey(userId),
    queryFn: ({ signal }) => client.getParentCode(signal),
  })
  const [code, setCode] = useState('')
  const [again, setAgain] = useState('')
  const [waiting, setWaiting] = useState(false)
  const save = useMutation({
    mutationFn: () => client.setParentCode(code),
    onSuccess: (saved) => {
      setCode('')
      setAgain('')
      queryClient.setQueryData(parentCodeKey(userId), saved)
    },
    onError: (error) => {
      if (errorCode(error) === 'REAUTH_REQUIRED') setWaiting(true)
    },
  })
  const shaped = parentCodeSchema.safeParse(code).success
  const mismatch = Boolean(again) && again !== code
  const failure =
    save.error && errorCode(save.error) !== 'REAUTH_REQUIRED'
      ? save.error
      : null

  return (
    <SurfacePanel>
      <Stack
        component="form"
        spacing={3}
        aria-labelledby="parent-code-title"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <Typography id="parent-code-title" component="h2" variant="h6">
          {t('parentCodeTitle')}
        </Typography>
        <Typography color="text.secondary">{t('parentCodeHelp')}</Typography>
        <QueryState
          error={state.error}
          fetching={state.isFetching}
          retry={() => void state.refetch()}
        />
        {state.data && (
          <Typography>
            {state.data.set && state.data.setAt
              ? t('parentCodeIsSet', { at: new Date(state.data.setAt) })
              : t('parentCodeUnset')}
          </Typography>
        )}
        {failure && (
          <Alert severity="error">{t(`errors:${errorCode(failure)}`)}</Alert>
        )}
        {save.isSuccess && (
          <Typography role="status">{t('parentCodeSaved')}</Typography>
        )}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            id="parent-code"
            type="password"
            label={t('parentCodeLabel')}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
            autoComplete="new-password"
            error={Boolean(code) && !shaped}
            helperText={t('parentCodeShape')}
            slotProps={{
              htmlInput: {
                inputMode: 'numeric',
                maxLength: maxParentCodeInput,
              },
            }}
            sx={{ flex: 1 }}
          />
          <TextField
            id="parent-code-again"
            type="password"
            label={t('parentCodeConfirm')}
            value={again}
            onChange={(event) => setAgain(event.target.value)}
            required
            autoComplete="new-password"
            error={mismatch}
            helperText={mismatch ? t('parentCodeMismatch') : ' '}
            slotProps={{
              htmlInput: {
                inputMode: 'numeric',
                maxLength: maxParentCodeInput,
              },
            }}
            sx={{ flex: 1 }}
          />
        </Stack>
        <Button
          type="submit"
          variant="outlined"
          sx={{ alignSelf: 'flex-start' }}
          disabled={!shaped || again !== code || save.isPending}
        >
          {t('parentCodeSave')}
        </Button>
      </Stack>
      <ReconfirmDialog
        open={waiting}
        help={t('parentCodeReconfirm')}
        onCancel={() => setWaiting(false)}
        onConfirmed={() => {
          setWaiting(false)
          save.mutate()
        }}
      />
    </SurfacePanel>
  )
}
