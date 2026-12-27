import { View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { PrivilegeCode } from '@promethee/api-client'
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
  Title,
  Text,
  Overline,
} from '../components/ui'
import { useCatalog, useLearningResume, useRewards } from '../learning/queries'
import type { Learner } from '../learning/queries'
import { useExclusive } from '../exclusive'
import { lessonRoute } from '../navigation'
import type { Navigate, Route } from '../navigation'
import { useLearningHistory } from '../progress/queries'
import { canOpenAssistant } from '../privileges'
import type { useProfile } from '../session/useSession'
import { space, usePalette } from '../theme'

/** Destinations of the site, then the account, by their labels. */
const destinations: [string, Route][] = [
  ['dashboard:explore', { name: 'catalog' }],
  ['navigation:projects', { name: 'projects' }],
  ['navigation:library', { name: 'library' }],
  ['navigation:progress', { name: 'progress', view: 'skills' }],
  ['navigation:account', { name: 'account' }],
]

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
    'assistant',
  ])
  const signOut = useExclusive(useMutation({ mutationFn: onSignOut }))
  const reads = (code: PrivilegeCode) =>
    Boolean(profile.data?.privileges.includes(code))

  return (
    <>
      <Panel>
        {profile.isPending && <Message busy>{t('mobile:loading')}</Message>}
        {/* A failed reload keeps the profile already read. */}
        {profile.isError && !profile.data && (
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
            <Title>
              {t('auth:welcome', { name: profile.data.displayName })}
            </Title>
            <Body muted>{t(`auth:${profile.data.role}`)}</Body>
          </>
        )}
        <Body muted>{t('mobile:connectedTo', { server })}</Body>
      </Panel>
      {/* As on the site: without the courses, no card reads them. */}
      {learner && reads('courses.read') && (
        <ResumeCard learner={learner} navigate={navigate} />
      )}
      {learner && reads('courses.read') && (
        <RecentCard
          learner={learner}
          navigate={navigate}
          withRewards={reads('skills.read')}
        />
      )}
      {/* Its screen tells a child whether a parent opened its assistant,
          and anyone a server without one or a phone without network. */}
      {learner && canOpenAssistant(profile.data) && (
        <Button
          label={t('assistant:open')}
          onPress={() => navigate({ name: 'assistant' })}
        />
      )}
      {/* The emergency page needs neither the network nor a right. */}
      {profile.data?.role === 'CHILD' && (
        <Button
          variant="text"
          tone="error"
          label={t('assistant:emergencyLink')}
          onPress={() => navigate({ name: 'emergency' })}
        />
      )}
      {learner &&
        destinations.map(([label, route]) => (
          <Button
            key={label}
            variant="outlined"
            label={t(label)}
            onPress={() => navigate(route)}
          />
        ))}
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
  withRewards,
}: {
  learner: Learner
  navigate: Navigate
  /** The badges need `skills.read`. */
  withRewards: boolean
}) {
  const { t } = useTranslation(['dashboard', 'curriculum'])
  // Cached as published content and shared with the courses screen.
  const catalog = useCatalog(learner)
  const rewards = useRewards(learner, withRewards)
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
        {rewards.data && (
          <MetaLabel tone="info">
            {`${t('metric', { count: rewards.data.lessons })} · ${t('completed')}`}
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
          onPress={() => navigate(lessonRoute(latest))}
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
      <Overline tone="primary" header>
        {t('resumeTitle')}
      </Overline>
      <QueryState query={query} loadingText={t('resumeLoading')} />
      {next && (
        <>
          <View style={{ gap: space(2) }}>
            <Text style={{ color: palette.info }}>
              {next.course.title} · {next.module.title}
            </Text>
            <Title>{next.lesson.title}</Title>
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
              navigate(
                lessonRoute({
                  courseSlug: next.course.slug,
                  moduleSlug: next.module.slug,
                  lessonSlug: next.lesson.slug,
                }),
              )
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
