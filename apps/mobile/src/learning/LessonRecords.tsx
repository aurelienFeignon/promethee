import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { maxArtifactPageSize } from '@promethee/api-client'
import {
  Body,
  Button,
  Choice,
  Message,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
} from '../components/ui'
import type { Navigate } from '../navigation'
import { space } from '../theme'
import { useMyArtifacts } from '../library/queries'
import { useRealization, useRewards } from './queries'
import type { LessonRef, useCompleteLesson, useCompletion } from './queries'

/**
 * End of the lesson: « Marquer la leçon comme terminée », then the
 * confirmation, the badges that this completion earned, from the API, and
 * the way to all the badges.
 */
export function LessonCompletion({
  lesson,
  status,
  complete,
  navigate,
}: {
  lesson: LessonRef
  status: ReturnType<typeof useCompletion>
  complete: ReturnType<typeof useCompleteLesson>
  navigate: Navigate
}) {
  const { t } = useTranslation(['curriculum', 'skills'])
  const completedAt = complete.data?.completedAt
  const rewards = useRewards(lesson, Boolean(completedAt))
  const unlocked =
    rewards.data?.badges.filter(({ earnedAt }) => earnedAt === completedAt) ??
    []
  return (
    <View style={{ gap: space(3) }}>
      <QueryState query={status} loadingText={t('loadingCompletion')} />
      {status.data?.completedAt ? (
        <>
          <Message tone="success">{t('finished')}</Message>
          {unlocked.map(({ id }) => (
            <Message key={id} tone="success">
              {t('skills:badgeUnlocked', {
                badge: t(`skills:rewards.${id}.title`),
              })}
            </Message>
          ))}
          <Button
            variant="text"
            label={t('skills:viewRewards')}
            onPress={() => navigate({ name: 'progress', view: 'skills' })}
          />
        </>
      ) : (
        status.data && (
          <>
            {complete.isError && <RequestError error={complete.error} />}
            <Button
              label={t(complete.busy ? 'savingCompletion' : 'markComplete')}
              disabled={complete.busy}
              onPress={() => complete.run()}
            />
          </>
        )
      )}
    </View>
  )
}

/**
 * STL file attached to the lesson as the learner's realization, picked
 * among the learner's files of the library. Without any, the library
 * uploads one; it is offered here as soon as it is uploaded. The 3D
 * preview stays on the site.
 */
export function LessonRealization({
  lesson,
  navigate,
}: {
  lesson: LessonRef
  navigate: Navigate
}) {
  const { t } = useTranslation('curriculum')
  const [notice, setNotice] = useState<'saved' | 'removed' | null>(null)
  const [choice, setChoice] = useState<string | null>(null)
  const { current, save, remove } = useRealization(lesson)
  const mine = useMyArtifacts(lesson)
  const realization = current.data?.realization ?? null
  const candidates =
    mine.data?.entries.filter(({ id }) => id !== realization?.id) ?? []
  const busy = save.busy || remove.busy
  return (
    <Panel>
      <SectionTitle tone="success">{t('realizationTitle')}</SectionTitle>
      <Body muted>{t('realizationHelp')}</Body>
      <QueryState query={current} loadingText={t('realizationLoading')} />
      {notice && (
        <Message tone="success">
          {t(notice === 'saved' ? 'realizationSaved' : 'realizationRemoved')}
        </Message>
      )}
      {current.data && !realization && <Body>{t('realizationEmpty')}</Body>}
      {realization && (
        <>
          <Body>{realization.filename}</Body>
          <Button
            variant="outlined"
            label={t('removeRealization', { name: realization.filename })}
            disabled={busy}
            onPress={() => {
              setNotice(null)
              remove.run(undefined, {
                onSuccess: () => setNotice('removed'),
              })
            }}
          />
        </>
      )}
      {remove.isError && <RequestError error={remove.error} />}
      {current.data && (
        <>
          <QueryState query={mine} loadingText={t('realizationLoading')} />
          {mine.data?.entries.length === 0 && (
            <>
              <Body muted>{t('realizationNoFiles')}</Body>
              <Button
                variant="outlined"
                label={t('realizationOpenLibrary')}
                onPress={() => navigate({ name: 'library' })}
              />
            </>
          )}
          {candidates.length > 0 && (
            <>
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel={t('realizationFile')}
                style={{ gap: space(2) }}
              >
                {candidates.map(({ id, filename }, index) => (
                  <Choice
                    key={id}
                    badge={String(index + 1)}
                    label={filename}
                    checked={choice === id}
                    disabled={busy}
                    onPress={() => {
                      save.reset()
                      setChoice(id)
                    }}
                  />
                ))}
              </View>
              <Body muted>
                {t('realizationFileHelp', { count: maxArtifactPageSize })}
              </Body>
              <Button
                label={t(
                  save.busy
                    ? 'savingRealization'
                    : realization
                      ? 'replaceRealization'
                      : 'saveRealization',
                )}
                disabled={!choice || busy}
                onPress={() => {
                  setNotice(null)
                  save.run(choice!, {
                    onSuccess: () => {
                      setNotice('saved')
                      setChoice(null)
                    },
                  })
                }}
              />
            </>
          )}
          {save.isError && <RequestError error={save.error} />}
        </>
      )}
    </Panel>
  )
}
