import { Text, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Body,
  Button,
  Message,
  Panel,
  MetaLabel,
  ProgressBar,
  QueryState,
  RequestError,
  SectionTitle,
  Wrap,
} from '../components/ui'
import { useCatalog, useLearningResume } from '../learning/queries'
import type { Learner } from '../learning/queries'
import { useExclusive } from '../exclusive'
import type { Navigate } from '../navigation'
import { useLearningHistory } from '../progress/queries'
import type { useProfile } from '../session/useSession'
import { space, usePalette } from '../theme'

/**
 * Home of the app, as the site's: the profile, the « Reprendre » card that
 * opens the lesson, the last lesson completed, and the ways to the five
 * destinations of the site and to the account, which holds the sign-out.
 * While the profile cannot be read, the account cannot open: the sign-out
 * stays here, beside the error, to revoke or forget the key.
 */
export function HomeScreen({
  server,
  profile,
  learner,
  navigate,
  onSignOut,
}: {
  server: string
  profile: ReturnType<typeof useProfile>
  /** The signed-in learner, once the profile is loaded. */
  learner: Learner | undefined
  navigate: Navigate
  onSignOut: () => Promise<void>
}) {
  const { t } = useTranslation([
    'mobile',
    'auth',
    'dashboard',
    'curriculum',
    'navigation',
  ])
  const palette = usePalette()
  const signOut = useExclusive(useMutation({ mutationFn: onSignOut }))

  return (
    <>
      <Panel>
        {profile.isPending && <Message busy>{t('mobile:loading')}</Message>}
        {profile.isError && (
          <>
            <RequestError error={profile.error} />
            <Button
              variant="outlined"
              label={t('common:retry')}
              onPress={() => void profile.refetch()}
            />
            <Body muted>{t('mobile:signOutHelp')}</Body>
            {signOut.isError && <RequestError error={signOut.error} />}
            <Button
              variant="outlined"
              label={t(signOut.busy ? 'auth:signingOut' : 'auth:signOut')}
              disabled={signOut.busy}
              onPress={() => signOut.run()}
            />
          </>
        )}
        {profile.data && (
          <>
            <Text
              accessibilityRole="header"
              style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}
            >
              {t('auth:welcome', { name: profile.data.displayName })}
            </Text>
            <Body muted>{t(`auth:${profile.data.role}`)}</Body>
          </>
        )}
        <Body muted>{t('mobile:connectedTo', { server })}</Body>
      </Panel>
      {learner && <ResumeCard learner={learner} navigate={navigate} />}
      {learner && <RecentCard learner={learner} navigate={navigate} />}
      {learner && (
        <>
          <Button
            variant="outlined"
            label={t('dashboard:explore')}
            onPress={() => navigate({ name: 'catalog' })}
          />
          <Button
            variant="outlined"
            label={t('navigation:projects')}
            onPress={() => navigate({ name: 'projects' })}
          />
          <Button
            variant="outlined"
            label={t('navigation:library')}
            onPress={() => navigate({ name: 'library' })}
          />
          <Button
            variant="outlined"
            label={t('navigation:progress')}
            onPress={() => navigate({ name: 'progress', view: 'skills' })}
          />
          <Button
            variant="outlined"
            label={t('navigation:account')}
            onPress={() => navigate({ name: 'account' })}
          />
        </>
      )}
    </>
  )
}

/**
 * The published courses and the lessons completed, then the last lesson
 * completed and the way to the history, as the site's home.
 */
function RecentCard({
  learner,
  navigate,
}: {
  learner: Learner
  navigate: Navigate
}) {
  const { t } = useTranslation(['dashboard', 'curriculum'])
  const catalog = useCatalog(learner)
  const recent = useLearningHistory(learner, 1)
  const latest = recent.data?.entries[0]
  return (
    <Panel>
      <Wrap>
        {catalog.data && (
          <MetaLabel tone="primary">
            {`${t('metric', { count: catalog.data.length })} · ${t('published')}`}
          </MetaLabel>
        )}
        {recent.data && (
          <MetaLabel tone="info">
            {`${t(recent.data.hasMore ? 'metricMore' : 'metric', {
              count: recent.data.entries.length,
            })} · ${t('completed')}`}
          </MetaLabel>
        )}
      </Wrap>
      <SectionTitle tone="info">{t('recent')}</SectionTitle>
      <QueryState
        query={recent}
        loadingText={t('curriculum:loadingCompletion')}
      />
      {latest && (
        <Button
          variant="text"
          label={latest.title}
          onPress={() =>
            navigate({
              name: 'lesson',
              courseSlug: latest.courseSlug,
              moduleSlug: latest.moduleSlug,
              lessonSlug: latest.lessonSlug,
            })
          }
        />
      )}
      {recent.data && !latest && (
        <Body muted>{t('curriculum:historyEmpty')}</Body>
      )}
      <Button
        variant="outlined"
        label={t('curriculum:history')}
        onPress={() => navigate({ name: 'progress', view: 'history' })}
      />
    </Panel>
  )
}

/**
 * « Reprendre mon apprentissage »: the lesson chosen by the API, its
 * bookmarked step, and the way into the lesson.
 */
function ResumeCard({
  learner,
  navigate,
}: {
  learner: Learner
  navigate: Navigate
}) {
  const { t } = useTranslation(['dashboard', 'curriculum'])
  const palette = usePalette()
  const query = useLearningResume(learner)
  const next = query.data?.resume
  const step = next?.step
    ? {
        label: t('curriculum:playerProgress', {
          step: next.step,
          count: next.lesson.stepCount,
        }),
        value: next.step,
      }
    : null
  return (
    <Panel>
      <Text
        accessibilityRole="header"
        style={{ color: palette.primary, fontWeight: '700', fontSize: 14 }}
      >
        {t('resumeTitle').toUpperCase()}
      </Text>
      <QueryState query={query} loadingText={t('resumeLoading')} />
      {next && (
        <>
          <View style={{ gap: space(2) }}>
            <Text style={{ color: palette.info }}>
              {next.course.title} · {next.module.title}
            </Text>
            <Text
              style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}
            >
              {next.lesson.title}
            </Text>
            <Body muted>
              {step?.label ?? t('resumeNext')} ·{' '}
              {t('curriculum:duration', { minutes: next.lesson.minutes })}
            </Body>
          </View>
          {step && (
            <ProgressBar
              label={step.label}
              value={step.value}
              max={next.lesson.stepCount}
              height={12}
            />
          )}
          <Button
            label={t(step ? 'resumeAction' : 'resumeStart')}
            onPress={() =>
              navigate({
                name: 'lesson',
                courseSlug: next.course.slug,
                moduleSlug: next.module.slug,
                lessonSlug: next.lesson.slug,
              })
            }
          />
        </>
      )}
      {query.data && !next && (
        <>
          <Body>{t('resumeEmpty')}</Body>
          <Button
            variant="outlined"
            label={t('resumeChoose')}
            onPress={() => navigate({ name: 'catalog' })}
          />
        </>
      )}
    </Panel>
  )
}
