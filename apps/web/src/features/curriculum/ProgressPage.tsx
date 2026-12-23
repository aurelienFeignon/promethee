import { useId } from 'react'
import { Box, Stack, Tab, Tabs } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { PageHeading } from '../../components/PageHeading'
import { HistoryPanel } from './HistoryPanel'
import { SkillsPanel } from './SkillsPanel'

export type ProgressView = 'skills' | 'history'

export const progressPaths: Record<ProgressView, string> = {
  skills: '/progress',
  history: '/progress/history',
}

const views = [
  ['skills', 'skills:title'],
  ['history', 'curriculum:history'],
] as const

/** Skills and learning history, one tab each, each with its own address. */
export function ProgressPage({
  userId,
  canReview,
  view,
}: {
  userId: string
  canReview: boolean
  view: ProgressView
}) {
  const { t } = useTranslation(['navigation', 'skills', 'curriculum'])
  const id = useId()
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <PageHeading title={t('navigation:progress')} />
      <Tabs
        value={view}
        aria-label={t('navigation:progressViews')}
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        {views.map(([value, label]) => (
          <Tab
            key={value}
            value={value}
            label={t(label)}
            component={Link}
            to={progressPaths[value]}
            id={`${id}-${value}`}
            aria-controls={`${id}-panel`}
            sx={{ minHeight: designTokens.touchSize }}
          />
        ))}
      </Tabs>
      <Box role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${view}`}>
        {view === 'skills' ? (
          <SkillsPanel userId={userId} canReview={canReview} />
        ) : (
          <HistoryPanel userId={userId} />
        )}
      </Box>
    </Stack>
  )
}
