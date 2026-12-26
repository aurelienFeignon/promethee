import { useState } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { Journal, PrintLaunches } from '@promethee/api-client'
import { PageControls } from '../../components/PageControls'
import { QueryState } from '../../components/QueryState'
import { raisedSx } from '../../theme'

interface EntryPage<Entry> {
  entries: Entry[]
  hasMore: boolean
}

/** A dated list, page by page, as the child and its parents read it. */
function EntryList<Entry extends { id: string; at: string }>({
  queryKey,
  load,
  loadingText,
  emptyText,
  describe,
}: {
  queryKey: readonly unknown[]
  load: (page: number, signal: AbortSignal) => Promise<EntryPage<Entry>>
  loadingText: string
  emptyText: string
  describe: (entry: Entry) => string
}) {
  const [page, setPage] = useState(1)
  const list = useQuery({
    queryKey: [...queryKey, page],
    queryFn: ({ signal }) => load(page, signal),
    placeholderData: keepPreviousData,
  })
  return (
    <Stack spacing={2}>
      <QueryState
        loading={list.isPending}
        loadingText={loadingText}
        error={list.error}
        fetching={list.isFetching}
        retry={() => void list.refetch()}
      />
      {list.data?.entries.length === 0 && (
        <Typography color="text.secondary">{emptyText}</Typography>
      )}
      {list.data && list.data.entries.length > 0 && (
        <Stack component="ol" spacing={1} sx={{ m: 0, p: 0 }}>
          {list.data.entries.map((entry) => (
            <Box
              component="li"
              key={entry.id}
              sx={{ ...raisedSx, listStyle: 'none', p: 2 }}
            >
              <Typography sx={{ overflowWrap: 'anywhere' }}>
                {describe(entry)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {new Date(entry.at).toLocaleString()}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
      {list.data && (
        <PageControls
          page={page}
          hasMore={list.data.hasMore}
          onPageChange={setPage}
        />
      )}
    </Stack>
  )
}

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
  return (
    <EntryList
      queryKey={queryKey}
      load={load}
      loadingText={t('journalLoading')}
      emptyText={t('journalEmpty')}
      describe={(entry) =>
        t(`event_${entry.type}`, {
          code: t(`code_${entry.code}`),
          actor: entry.actor ?? t('system'),
        })
      }
    />
  )
}

/**
 * The journal « who started » (ADR 0006, T8): the adult, the file and the
 * date of each print noted, alike for the child and its parents.
 */
export function PrintLaunchList({
  queryKey,
  load,
}: {
  queryKey: readonly unknown[]
  load: (page: number, signal: AbortSignal) => Promise<PrintLaunches>
}) {
  const { t } = useTranslation('accounts')
  return (
    <EntryList
      queryKey={queryKey}
      load={load}
      loadingText={t('printLaunchesLoading')}
      emptyText={t('printLaunchesEmpty')}
      describe={(entry) =>
        t('printLaunchEntry', {
          adult: entry.adult ?? t('printLaunchAdultGone'),
          name: entry.filename,
        })
      }
    />
  )
}
