import { useTranslation } from 'react-i18next'
import { Body, Tabs } from '../components/ui'
import type { Learner } from '../learning/queries'
import type { Navigate, ProgressView } from '../navigation'
import { HistoryPanel } from '../progress/History'
import { SkillsPanel } from '../progress/Skills'

/**
 * « Progrès », as on the site: the skills with the badges and points, and
 * the learning history, one tab each. Each tab is its own route, so the
 * back button returns to the previous one, as the browser does.
 */
export function ProgressScreen({
  learner,
  view,
  canReview,
  navigate,
}: {
  learner: Learner
  view: ProgressView
  canReview: boolean
  navigate: Navigate
}) {
  const { t } = useTranslation(['navigation', 'skills', 'curriculum'])
  return (
    <>
      <Body muted>{t('navigation:progressEyebrow')}</Body>
      <Tabs
        label={t('navigation:progressViews')}
        value={view}
        tabs={[
          { value: 'skills', label: t('skills:title') },
          { value: 'history', label: t('curriculum:history') },
        ]}
        onChange={(next) => navigate({ name: 'progress', view: next })}
      />
      {view === 'skills' ? (
        <SkillsPanel
          learner={learner}
          canReview={canReview}
          navigate={navigate}
        />
      ) : (
        <HistoryPanel learner={learner} navigate={navigate} />
      )}
    </>
  )
}
