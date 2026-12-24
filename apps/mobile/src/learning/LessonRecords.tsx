import { useState } from 'react'
import { View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { maxArtifactPageSize } from '@promethee/api-client'
import {
  Body,
  Button,
  Choice,
  Notice,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
} from '../components/ui'
import { space } from '../theme'
import { useMyArtifacts, useRealization } from './queries'
import type { LessonRef, useCompleteLesson, useCompletion } from './queries'

/**
 * End of the lesson: « Marquer la leçon comme terminée », then the
 * confirmation and the badges that this completion earned, from the API.
 */
export function LessonCompletion({
  lesson,
  status,
  complete,
}: {
  lesson: LessonRef
  status: ReturnType<typeof useCompletion>
  complete: ReturnType<typeof useCompleteLesson>
}) {
  const { t } = useTranslation(['curriculum', 'skills'])
  const completedAt = complete.data?.completedAt
  const rewards = useQuery({
    queryKey: ['learning-rewards', lesson.userId],
    queryFn: ({ signal }) => lesson.client.getRewards(signal),
    enabled: Boolean(completedAt),
  })
  const unlocked =
    rewards.data?.badges.filter(({ earnedAt }) => earnedAt === completedAt) ??
    []
  return (
    <View style={{ gap: space(3) }}>
      <QueryState query={status} loadingText={t('loadingCompletion')} />
      {status.data?.completedAt ? (
        <>
          <Notice tone="success">{t('finished')}</Notice>
          {unlocked.map(({ id }) => (
            <Notice key={id} tone="success">
              {t('skills:badgeUnlocked', {
                badge: t(`skills:rewards.${id}.title`),
              })}
            </Notice>
          ))}
        </>
      ) : (
        status.isSuccess && (
          <>
            {complete.isError && <RequestError error={complete.error} />}
            <Button
              label={t(
                complete.isPending ? 'savingCompletion' : 'markComplete',
              )}
              disabled={complete.isPending}
              onPress={() => complete.mutate()}
            />
          </>
        )
      )}
    </View>
  )
}

/**
 * STL file attached to the lesson as the learner's realization. The app
 * picks among the files already in the library: uploading stays on the
 * site, as does the 3D preview.
 */
export function LessonRealization({ lesson }: { lesson: LessonRef }) {
  const { t } = useTranslation(['curriculum', 'mobile'])
  const [notice, setNotice] = useState<'saved' | 'removed' | null>(null)
  const [choice, setChoice] = useState<string | null>(null)
  const { current, save, remove } = useRealization(lesson)
  const mine = useMyArtifacts(lesson)
  const realization = current.data?.realization ?? null
  const candidates =
    mine.data?.entries.filter(({ id }) => id !== realization?.id) ?? []
  const busy = save.isPending || remove.isPending
  return (
    <Panel>
      <SectionTitle tone="success">{t('realizationTitle')}</SectionTitle>
      <Body muted>{t('realizationHelp')}</Body>
      <QueryState query={current} loadingText={t('realizationLoading')} />
      {notice && (
        <Notice tone="success">
          {t(notice === 'saved' ? 'realizationSaved' : 'realizationRemoved')}
        </Notice>
      )}
      {current.isSuccess && !realization && (
        <Body>{t('realizationEmpty')}</Body>
      )}
      {realization && (
        <>
          <Body>{realization.filename}</Body>
          <Button
            variant="outlined"
            label={t('removeRealization', { name: realization.filename })}
            disabled={busy}
            onPress={() => {
              setNotice(null)
              remove.mutate(undefined, {
                onSuccess: () => setNotice('removed'),
              })
            }}
          />
        </>
      )}
      {remove.isError && <RequestError error={remove.error} />}
      {current.isSuccess && (
        <>
          <QueryState query={mine} loadingText={t('realizationLoading')} />
          {mine.isSuccess && mine.data.entries.length === 0 && (
            <Body muted>
              {t('realizationNoFiles')} {t('mobile:realizationOnSite')}
            </Body>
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
                  save.isPending
                    ? 'savingRealization'
                    : realization
                      ? 'replaceRealization'
                      : 'saveRealization',
                )}
                disabled={!choice || busy}
                onPress={() => {
                  setNotice(null)
                  save.mutate(choice!, {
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
