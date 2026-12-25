import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { errorCode } from '@promethee/api-client'
import type { PendingAdult } from '@promethee/api-client'
import { useApiClient } from '../../api'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { raisedSx } from '../../theme'
import { AgentLimitPanel } from '../assistant/AgentLimitPanel'

/** Operator's screen: the adults who signed up, approved or refused. */
export function ApprovalsPage({ userId }: { userId: string }) {
  const { t } = useTranslation(['accounts', 'errors'])
  const queryClient = useQueryClient()
  const client = useApiClient()
  const queryKey = ['pending-adults', userId]
  const pending = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.listPendingAdults(signal),
  })
  const decide = useMutation({
    mutationFn: ({
      adult,
      approve,
    }: {
      adult: PendingAdult
      approve: boolean
    }) =>
      approve ? client.approveAdult(adult.id) : client.refuseAdult(adult.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })

  return (
    <Stack component="main" spacing={4}>
      <PageHeading title={t('approvalsTitle')} summary={t('approvalsHelp')} />
      <SurfacePanel>
        <Stack spacing={3}>
          <QueryState
            loading={pending.isPending}
            loadingText={t('approvalsLoading')}
            error={pending.error}
            fetching={pending.isFetching}
            retry={() => void pending.refetch()}
          />
          {decide.isError && (
            <Alert severity="error">
              {t(`errors:${errorCode(decide.error)}`)}
            </Alert>
          )}
          {pending.data?.length === 0 && (
            <Typography color="text.secondary">
              {t('approvalsEmpty')}
            </Typography>
          )}
          {pending.data && pending.data.length > 0 && (
            <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
              {pending.data.map((adult) => (
                <Box
                  component="li"
                  key={adult.id}
                  sx={{ ...raisedSx, listStyle: 'none', p: 3 }}
                >
                  <Stack spacing={1}>
                    <Typography sx={{ fontWeight: 600 }}>
                      {adult.displayName}
                    </Typography>
                    <Typography sx={{ overflowWrap: 'anywhere' }}>
                      {adult.email}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t('signedUpAt', { at: new Date(adult.createdAt) })}
                    </Typography>
                    <Stack direction="row" spacing={2}>
                      <Button
                        variant="contained"
                        aria-label={t('approveAccount', {
                          name: adult.displayName,
                        })}
                        disabled={decide.isPending}
                        onClick={() => decide.mutate({ adult, approve: true })}
                      >
                        {t('approve')}
                      </Button>
                      <Button
                        color="error"
                        aria-label={t('refuseAccount', {
                          name: adult.displayName,
                        })}
                        disabled={decide.isPending}
                        onClick={() => decide.mutate({ adult, approve: false })}
                      >
                        {t('refuse')}
                      </Button>
                    </Stack>
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </Stack>
      </SurfacePanel>
      <AgentLimitPanel userId={userId} />
    </Stack>
  )
}
