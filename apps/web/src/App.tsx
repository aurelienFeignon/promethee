import { useEffect, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Container from '@mui/material/Container'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useTranslation } from 'react-i18next'

import { PageHeading } from './components/PageHeading'
import { SurfacePanel } from './components/SurfacePanel'
import { QueryState } from './components/QueryState'

export default function App({ profile }: { profile?: ReactNode }) {
  const { t, i18n } = useTranslation(['common', 'dashboard', 'errors'])
  const language = resolveLocale(i18n.resolvedLanguage)
  const info = useQuery({
    queryKey: ['info', language],
    queryFn: ({ signal }) =>
      createApiClient({ getLanguage: () => language }).getInfo(signal),
    retry: false,
  })
  useEffect(() => {
    document.title = t('common:brand')
  }, [t])

  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 8, md: 16 } }}>
      <Stack spacing={8}>
        <PageHeading title={t('common:brand')} summary={t('common:tagline')} />
        {profile}
        <SurfacePanel labelId="api-status">
          <Stack spacing={3}>
            <Typography id="api-status" component="h2" variant="h6">
              {t('dashboard:status')}
            </Typography>
            <QueryState
              loading={info.isPending}
              error={info.error}
              fetching={info.isFetching}
              loadingText={t('dashboard:loading')}
              retry={() => void info.refetch()}
            />
            {info.isSuccess && (
              <Alert severity="success" role="status">
                {t('dashboard:connected', {
                  name: info.data.name,
                  version: info.data.apiVersion,
                })}
              </Alert>
            )}
          </Stack>
        </SurfacePanel>
      </Stack>
    </Container>
  )
}
