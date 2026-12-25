import { Chip, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { JournalList } from './JournalList'

/** « Ce que voient tes parents »: the child's privileges and journal. */
export function TransparencyPage({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation(['accounts', 'errors'])
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const oversight = useQuery({
    queryKey: ['oversight', userId],
    queryFn: ({ signal }) => client.getOversight(signal),
  })
  const format = new Intl.ListFormat(i18n.resolvedLanguage, {
    type: 'conjunction',
  })

  return (
    <Stack component="main" spacing={4}>
      <PageHeading
        title={t('transparencyTitle')}
        summary={t('transparencyHelp')}
      />
      <SurfacePanel>
        <Stack spacing={3}>
          <QueryState
            loading={oversight.isPending}
            error={oversight.error}
            fetching={oversight.isFetching}
            retry={() => void oversight.refetch()}
          />
          {oversight.data && (
            <>
              <Typography>
                {t('transparencyParents', {
                  names: format.format(
                    oversight.data.guardians.map(
                      ({ displayName }) => displayName,
                    ),
                  ),
                })}
              </Typography>
              <Typography component="h2" variant="h6">
                {t('transparencyOpen')}
              </Typography>
              {oversight.data.privileges.length === 0 ? (
                <Typography color="text.secondary">
                  {t('transparencyNone')}
                </Typography>
              ) : (
                <Stack
                  component="ul"
                  direction="row"
                  useFlexGap
                  spacing={1}
                  sx={{ flexWrap: 'wrap', m: 0, p: 0 }}
                >
                  {oversight.data.privileges.map(({ code }) => (
                    <Chip component="li" key={code} label={t(`code_${code}`)} />
                  ))}
                </Stack>
              )}
            </>
          )}
        </Stack>
      </SurfacePanel>
      <SurfacePanel>
        <Stack spacing={3}>
          <Typography component="h2" variant="h6">
            {t('journalTitle')}
          </Typography>
          <JournalList
            queryKey={['privilege-journal', userId, userId]}
            load={(page, signal) => client.getMyJournal(page, signal)}
          />
        </Stack>
      </SurfacePanel>
    </Stack>
  )
}
