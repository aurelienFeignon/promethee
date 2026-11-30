import { useState } from 'react'
import {
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { lessonPath } from './lessonPath'

export function HistoryPage({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation('curriculum')
  const [page, setPage] = useState(1)
  const language = resolveLocale(i18n.resolvedLanguage)
  const dates = new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const history = useQuery({
    queryKey: ['learning-history', userId, page, language],
    queryFn: ({ signal }) =>
      createApiClient({ getLanguage: () => language }).getLearningHistory(
        page,
        signal,
      ),
    retry: false,
  })

  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <PageHeading title={t('history')} />
      <QueryState
        loading={history.isPending}
        loadingText={t('loadingCompletion')}
        error={history.error}
        fetching={history.isFetching}
        retry={() => void history.refetch()}
      />
      {history.data && (
        <SurfacePanel>
          {history.data.entries.length ? (
            <List disablePadding>
              {history.data.entries.map((item, index) => {
                const path = lessonPath(
                  item.courseSlug,
                  item.moduleSlug,
                  item.lessonSlug,
                )
                return (
                  <ListItem key={path} disablePadding>
                    <ListItemButton
                      component={Link}
                      to={path}
                      divider={index + 1 < history.data.entries.length}
                      sx={{
                        borderRadius: 1,
                        minHeight: designTokens.touchSize,
                      }}
                    >
                      <ListItemText
                        primary={<span lang={item.locale}>{item.title}</span>}
                        secondary={
                          <time dateTime={item.completedAt}>
                            {dates.format(new Date(item.completedAt))}
                          </time>
                        }
                      />
                    </ListItemButton>
                  </ListItem>
                )
              })}
            </List>
          ) : (
            <Typography>{t('historyEmpty')}</Typography>
          )}
        </SurfacePanel>
      )}
      {(page > 1 || history.data?.hasMore) && (
        <Stack
          direction="row"
          useFlexGap
          spacing={2}
          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Button onClick={() => setPage(page - 1)} disabled={page === 1}>
            {t('previousPage')}
          </Button>
          <Typography role="status">{t('historyPage', { page })}</Typography>
          <Button
            onClick={() => setPage(page + 1)}
            disabled={!history.data?.hasMore}
          >
            {t('nextPage')}
          </Button>
        </Stack>
      )}
    </Stack>
  )
}
