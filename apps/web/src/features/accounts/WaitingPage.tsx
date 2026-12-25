import { Alert, Button, Stack, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient, errorCode } from '@promethee/api-client'
import type { Profile } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { SurfacePanel } from '../../components/SurfacePanel'

/**
 * The only page of a pending account: an adult waits for the operator, a
 * child shows the code its parent types to claim it.
 */
export function WaitingPage({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation(['accounts', 'errors'])
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const invitation = useMutation({ mutationFn: client.requestInvitation })
  const child = profile.status === 'PENDING_CLAIM'

  return (
    <SurfacePanel>
      <Stack spacing={3}>
        <Typography component="h2" variant="h5">
          {t('waitingTitle')}
        </Typography>
        <Typography>{t(child ? 'waitingClaim' : 'waitingApproval')}</Typography>
        {child && invitation.data && (
          <Stack spacing={1} role="status">
            <Typography
              variant="h4"
              sx={{ fontFamily: 'var(--mui-font-mono, monospace)' }}
            >
              {t('code', { code: invitation.data.code })}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('codeExpires', { at: new Date(invitation.data.expiresAt) })}
            </Typography>
          </Stack>
        )}
        {invitation.isError && (
          <Alert severity="error">
            {t(`errors:${errorCode(invitation.error)}`)}
          </Alert>
        )}
        {child && (
          <Button
            variant="contained"
            sx={{ alignSelf: 'flex-start' }}
            disabled={invitation.isPending}
            onClick={() => invitation.mutate()}
          >
            {t(invitation.data ? 'newCode' : 'showCode')}
          </Button>
        )}
        <Typography variant="body2" color="text.secondary">
          {t('waitingPurge')}
        </Typography>
      </Stack>
    </SurfacePanel>
  )
}
