import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Body,
  LinkRow,
  PageControls,
  Panel,
  QueryState,
} from '../components/ui'
import { useDate } from '../format'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { useLearningHistory } from './queries'

/**
 * The « Historique » tab: the lessons completed, latest first, page by
 * page, each with its date and time and its realization, and opening its
 * lesson, as on the site.
 */
export function HistoryPanel({
  learner,
  navigate,
}: {
  learner: Learner
  navigate: Navigate
}) {
  const { t } = useTranslation('curriculum')
  const [page, setPage] = useState(1)
  const history = useLearningHistory(learner, page)
  const date = useDate({ dateStyle: 'medium', timeStyle: 'short' })
  const entries = history.data?.entries ?? []
  return (
    <>
      <QueryState query={history} loadingText={t('loadingCompletion')} />
      {history.data && entries.length === 0 && (
        <Panel>
          <Body>{t('historyEmpty')}</Body>
        </Panel>
      )}
      {entries.length > 0 && (
        <Panel>
          {entries.map((entry) => (
            <LinkRow
              key={`${entry.courseSlug}/${entry.moduleSlug}/${entry.lessonSlug}`}
              title={entry.title}
              detail={[
                date(entry.completedAt),
                entry.realization &&
                  t('historyRealization', { name: entry.realization }),
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() =>
                navigate({
                  name: 'lesson',
                  courseSlug: entry.courseSlug,
                  moduleSlug: entry.moduleSlug,
                  lessonSlug: entry.lessonSlug,
                })
              }
            />
          ))}
        </Panel>
      )}
      <PageControls
        page={page}
        hasMore={history.data?.hasMore ?? false}
        onPageChange={setPage}
      />
    </>
  )
}
