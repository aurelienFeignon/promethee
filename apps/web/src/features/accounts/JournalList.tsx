import { useState } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { Journal } from '@promethee/api-client'
import { PageControls } from '../../components/PageControls'
import { QueryState } from '../../components/QueryState'
import { raisedSx } from '../../theme'

/**
 * Journal of the privileges of a child, page by page: the child and its
 * parents read the same entries (ADR 0003).
 */
export function JournalList({
  queryKey,
  load,
}: {
  queryKey: readonly unknown[]
  load: (page: number, signal: AbortSignal) => Promise<Journal>
}) {
  const { t } = useTranslation('accounts')
  const [page, setPage] = useState(1)
  const journal = useQuery({
    queryKey: [...queryKey, page],
    queryFn: ({ signal }) => load(page, signal),
    placeholderData: keepPreviousData,
  })
  return (
    <Stack spacing={2}>
      <QueryState
        loading={journal.isPending}
        loadingText={t('journalLoading')}
        error={journal.error}
        fetching={journal.isFetching}
        retry={() => void journal.refetch()}
      />
      {journal.data?.entries.length === 0 && (
        <Typography color="text.secondary">{t('journalEmpty')}</Typography>
      )}
      {journal.data && journal.data.entries.length > 0 && (
        <Stack component="ol" spacing={1} sx={{ m: 0, p: 0 }}>
          {journal.data.entries.map((entry) => (
            <Box
              component="li"
              key={entry.id}
              sx={{ ...raisedSx, listStyle: 'none', p: 2 }}
            >
              <Typography>
                {t(`event_${entry.type}`, {
                  code: t(`code_${entry.code}`),
                  actor: entry.actor ?? t('system'),
                })}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {new Date(entry.at).toLocaleString()}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
      {journal.data && (
        <PageControls
          page={page}
          hasMore={journal.data.hasMore}
          onPageChange={setPage}
        />
      )}
    </Stack>
  )
}
