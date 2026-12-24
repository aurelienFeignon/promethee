import { useId } from 'react'
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ApiError, createApiClient } from '@promethee/api-client'
import type { Device } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { QueryState } from '../../components/QueryState'
import { raisedSx } from '../../theme'

export const devicesKey = (userId: string) => ['devices', userId] as const

/**
 * « Appareils connectés » section of the account settings: the mobile
 * devices holding a key of the account, each revocable (ADR 0004).
 */
export function DevicesPanel({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation(['auth', 'errors'])
  const titleId = useId()
  const queryClient = useQueryClient()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const queryKey = devicesKey(userId)
  const devices = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.listDevices(signal),
  })
  const revoke = useMutation({
    mutationFn: async (device: Device) => {
      await client.revokeDevice(device.id)
      return device
    },
    // A device already revoked elsewhere is gone too: refresh either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })
  const revokeError =
    revoke.error instanceof ApiError ? revoke.error.code : 'INTERNAL_ERROR'

  return (
    <Stack component="section" spacing={2} aria-labelledby={titleId}>
      <Typography id={titleId} component="h3" variant="h6">
        {t('devicesTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('devicesHelp')}
      </Typography>
      <QueryState
        loading={devices.isPending}
        loadingText={t('devicesLoading')}
        error={devices.error}
        fetching={devices.isFetching}
        retry={() => void devices.refetch()}
      />
      {devices.data?.length === 0 && (
        <Typography color="text.secondary">{t('devicesEmpty')}</Typography>
      )}
      {devices.data && devices.data.length > 0 && (
        <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
          {devices.data.map((device) => (
            <Box
              component="li"
              key={device.id}
              sx={{ ...raisedSx, listStyle: 'none', p: 3 }}
            >
              <Stack spacing={2}>
                <Stack
                  direction="row"
                  spacing={2}
                  useFlexGap
                  sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <Typography
                    sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}
                  >
                    {device.name}
                  </Typography>
                  {device.current && (
                    <Chip size="small" label={t('deviceCurrent')} />
                  )}
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {t('deviceDates', {
                    added: new Date(device.createdAt),
                    used: new Date(device.lastUsedAt),
                  })}
                </Typography>
                <Button
                  variant="outlined"
                  color="error"
                  sx={{ alignSelf: 'flex-start' }}
                  aria-label={t('revokeDevice', { name: device.name })}
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(device)}
                >
                  {t('revoke')}
                </Button>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
      {revoke.isSuccess && (
        <Typography role="status">
          {t('deviceRevoked', { name: revoke.data.name })}
        </Typography>
      )}
      {revoke.isError && (
        <Alert severity="error">{t(`errors:${revokeError}`)}</Alert>
      )}
    </Stack>
  )
}
