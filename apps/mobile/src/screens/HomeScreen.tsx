import { useMutation } from '@tanstack/react-query'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Body,
  Button,
  Message,
  Panel,
  ProgressBar,
  QueryState,
  RequestError,
} from '../components/ui'
import { useLearningResume } from '../learning/queries'
import type { Learner } from '../learning/queries'
import { useExclusive } from '../exclusive'
import type { Navigate } from '../navigation'
import type { useProfile } from '../session/useSession'
import { space, usePalette } from '../theme'

/**
 * Home of the app: the profile, the « Reprendre » card that opens the
 * lesson, the ways to the courses and the projects, and the sign-out.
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
      {learner && (
        <Button
          variant="outlined"
          label={t('dashboard:explore')}
          onPress={() => navigate({ name: 'catalog' })}
        />
      )}
      {learner && (
        <Button
          variant="outlined"
          label={t('navigation:projects')}
          onPress={() => navigate({ name: 'projects' })}
        />
      )}
      <Panel>
        <Body muted>{t('mobile:signOutHelp')}</Body>
        {signOut.isError && <RequestError error={signOut.error} />}
        <Button
          variant="outlined"
          label={t(signOut.busy ? 'auth:signingOut' : 'auth:signOut')}
          disabled={signOut.busy}
          onPress={() => signOut.run()}
        />
      </Panel>
    </>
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
