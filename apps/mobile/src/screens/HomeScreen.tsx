import { useMutation, useQuery } from '@tanstack/react-query'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@promethee/api-client'
import type { MobileClient } from '../api'
import { Body, Button, Message, Panel } from '../components/ui'
import { profileKey } from '../session/useSession'
import { space, usePalette } from '../theme'

/** Translated error of a request, announced at once. */
function RequestError({ error }: { error: unknown }) {
  const { t } = useTranslation('errors')
  return (
    <Message tone="error">
      {error instanceof ApiError
        ? t(error.code, { ...error.params })
        : t('INTERNAL_ERROR')}
    </Message>
  )
}

/**
 * First home of the app: the profile and the « Reprendre » card prove the
 * chain app → Access → API with the device key.
 */
export function HomeScreen({
  client,
  server,
  onSignOut,
}: {
  client: MobileClient
  server: string
  onSignOut: () => Promise<void>
}) {
  const { t } = useTranslation(['mobile', 'auth', 'dashboard', 'curriculum'])
  const palette = usePalette()
  const profile = useQuery({
    queryKey: profileKey,
    queryFn: ({ signal }) => client.getProfile(signal),
  })
  const resume = useQuery({
    queryKey: ['resume', profile.data?.id],
    queryFn: ({ signal }) => client.getLearningResume(signal),
    enabled: Boolean(profile.data),
  })
  const signOut = useMutation({ mutationFn: onSignOut })
  const next = resume.data?.resume

  return (
    <>
      <Panel>
        {profile.isPending && <Message>{t('mobile:loading')}</Message>}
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
      {profile.data && (
        <Panel>
          <Text
            accessibilityRole="header"
            style={{ color: palette.primary, fontWeight: '700', fontSize: 14 }}
          >
            {t('dashboard:resumeTitle').toUpperCase()}
          </Text>
          {resume.isPending && (
            <Message>{t('dashboard:resumeLoading')}</Message>
          )}
          {resume.isError && <RequestError error={resume.error} />}
          {resume.data && !next && <Body>{t('dashboard:resumeEmpty')}</Body>}
          {next && (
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
                {next.step
                  ? t('curriculum:playerProgress', {
                      step: next.step,
                      count: next.lesson.stepCount,
                    })
                  : t('dashboard:resumeNext')}
              </Body>
            </View>
          )}
        </Panel>
      )}
      <Panel>
        <Body muted>{t('mobile:signOutHelp')}</Body>
        {signOut.isError && <RequestError error={signOut.error} />}
        <Button
          variant="outlined"
          label={t(signOut.isPending ? 'auth:signingOut' : 'auth:signOut')}
          disabled={signOut.isPending}
          onPress={() => signOut.mutate()}
        />
      </Panel>
    </>
  )
}
