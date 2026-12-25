import { useState } from 'react'
import type { FormEvent } from 'react'
import { Alert, Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  agentSettingsKey,
  errorCode,
  maxAgentDailyMessages,
} from '@promethee/api-client'
import { useApiClient } from '../../api'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'

/**
 * The operator's daily limit of the assistant (ADR 0006, T3): messages a
 * day for each adult, 50 until it is changed.
 */
export function AgentLimitPanel({ userId }: { userId: string }) {
  const { t } = useTranslation(['assistant', 'common', 'errors'])
  const client = useApiClient()
  const queryClient = useQueryClient()
  const queryKey = agentSettingsKey(userId)
  const settings = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.getAgentSettings(signal),
  })
  const [value, setValue] = useState<string | null>(null)
  const shown = value ?? String(settings.data?.dailyMessages ?? '')
  const save = useMutation({
    mutationFn: (dailyMessages: number) =>
      client.setAgentSettings({ dailyMessages }),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKey, saved)
      setValue(null)
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate(Number(shown))
  }
  const valid = /^\d+$/.test(shown) && Number(shown) <= maxAgentDailyMessages

  return (
    <SurfacePanel labelId="agent-limit-title">
      <Stack component="form" spacing={3} onSubmit={submit}>
        <Typography id="agent-limit-title" component="h2" variant="h6">
          {t('limitTitle')}
        </Typography>
        <Typography color="text.secondary">{t('limitHelp')}</Typography>
        <QueryState
          loading={settings.isPending}
          loadingText={t('loading')}
          error={settings.error}
          fetching={settings.isFetching}
          retry={() => void settings.refetch()}
        />
        {settings.isSuccess && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { sm: 'flex-start' } }}
          >
            <TextField
              id="agent-limit"
              label={t('limitLabel')}
              type="number"
              value={shown}
              onChange={(event) => setValue(event.target.value)}
              error={!valid}
              slotProps={{
                htmlInput: { min: 0, max: maxAgentDailyMessages, step: 1 },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={!valid || save.isPending}
            >
              {t(save.isPending ? 'common:saving' : 'common:save')}
            </Button>
          </Stack>
        )}
        {save.isSuccess && (
          <Alert severity="success" role="status">
            {t('limitSaved', { count: save.data.dailyMessages })}
          </Alert>
        )}
        {save.isError && (
          <Alert severity="error">{t(`errors:${errorCode(save.error)}`)}</Alert>
        )}
      </Stack>
    </SurfacePanel>
  )
}
