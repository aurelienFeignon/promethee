import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { i18n as I18n } from 'i18next'
import { I18nextProvider, useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query'
import { createI18n, resolveLocale } from '@promethee/i18n'
import {
  Body,
  Button,
  Message,
  Panel,
  QueryState,
  RequestError,
  Screen,
} from './components/ui'
import { configuredServer } from './config'
import { initialLocale } from './i18n'
import type { MobileClient } from './api'
import { routeKey, useNavigator } from './navigation'
import { AccessScreen } from './screens/AccessScreen'
import { CatalogScreen } from './screens/CatalogScreen'
import { CourseScreen } from './screens/CourseScreen'
import { HomeScreen } from './screens/HomeScreen'
import { LessonScreen } from './screens/LessonScreen'
import { SignInScreen } from './screens/SignInScreen'
import { profileKey, useSession } from './session/useSession'
import { space } from './theme'
import { loadState, saveLanguage } from './storage'

type ErrorHandler = { current: (error: unknown) => void }

/** Page frame with the language switch, shared by every step. */
function Page({ title, children }: { title: string; children: ReactNode }) {
  const { i18n } = useTranslation()
  return (
    <Screen
      title={title}
      onLanguage={(language) => {
        const locale = resolveLocale(language)
        void saveLanguage(locale)
        void i18n.changeLanguage(locale)
      }}
    >
      {children}
    </Screen>
  )
}

function Workshop({
  server,
  queries,
  onError,
}: {
  server: string
  queries: QueryClient
  onError: ErrorHandler
}) {
  const { t, i18n } = useTranslation(['mobile', 'errors', 'common'])
  const session = useSession(server, () => resolveLocale(i18n.resolvedLanguage))
  // Any request may find the Access pass or the device key ended.
  useEffect(() => {
    onError.current = (error) => void session.handleError(error, queries)
  })

  const { phase } = session
  switch (phase.name) {
    case 'loading':
      return (
        <Page title={t('common:workshop')}>
          <Message>{t('loading')}</Message>
        </Page>
      )
    case 'access':
      return (
        <Page title={t('accessTitle')}>
          <AccessScreen
            server={server}
            expired={phase.expired}
            onPassed={session.accessPassed}
          />
        </Page>
      )
    case 'unreachable':
      return (
        <Page title={t('common:workshop')}>
          <Panel>
            <RequestError error={phase.error} />
            <Body muted>{server}</Body>
            <Button label={t('common:retry')} onPress={session.retry} />
          </Panel>
        </Page>
      )
    case 'signIn':
      return (
        <Page title={t('signInTitle')}>
          <SignInScreen
            onSignIn={(payload) => session.signIn(payload, queries)}
          />
        </Page>
      )
    case 'home':
      return (
        <SignedIn
          client={session.client}
          server={server}
          onSignOut={() => session.signOut(queries)}
        />
      )
  }
}

/**
 * The signed-in app: a stack of screens from home, as the site's routes.
 * Each screen gets its own page, scrolled to the top.
 */
function SignedIn({
  client,
  server,
  onSignOut,
}: {
  client: MobileClient
  server: string
  onSignOut: () => Promise<void>
}) {
  const { t } = useTranslation(['mobile', 'common', 'navigation', 'curriculum'])
  const { route, navigate, back, canGoBack } = useNavigator()
  const profile = useQuery({
    queryKey: profileKey,
    queryFn: ({ signal }) => client.getProfile(signal),
  })
  const learner = profile.data && { client, userId: profile.data.id }
  let content: ReactNode
  if (route.name === 'home')
    content = (
      <HomeScreen
        client={client}
        server={server}
        navigate={navigate}
        onSignOut={onSignOut}
      />
    )
  else if (!learner)
    content = <QueryState query={profile} loadingText={t('loading')} />
  else if (route.name === 'catalog')
    content = (
      <CatalogScreen
        learner={learner}
        learnerAge={profile.data?.age ?? null}
        navigate={navigate}
      />
    )
  else if (route.name === 'course')
    content = (
      <CourseScreen
        learner={learner}
        courseSlug={route.courseSlug}
        navigate={navigate}
      />
    )
  else
    content = (
      <LessonScreen learner={learner} slugs={route} navigate={navigate} />
    )
  return (
    <Page
      key={routeKey(route)}
      title={t(route.name === 'home' ? 'common:workshop' : 'navigation:paths')}
    >
      {canGoBack && (
        <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
          <Button variant="outlined" label={t('back')} onPress={back} />
          <Button
            variant="text"
            label={t('navigation:home')}
            onPress={() => navigate({ name: 'home' })}
          />
        </View>
      )}
      {content}
    </Page>
  )
}

/** The build has no valid EXPO_PUBLIC_API_URL: nothing to connect to. */
function MissingServer() {
  const { t } = useTranslation(['mobile', 'common'])
  return (
    <Page title={t('common:workshop')}>
      <Message tone="error">{t('serverMissing')}</Message>
    </Page>
  )
}

/**
 * Root of the app. `server` comes from EXPO_PUBLIC_API_URL at build time;
 * `retry` is false in the tests.
 */
export function App({
  server = configuredServer.url,
  retry = 2,
}: {
  server?: string | null
  retry?: number | false
}) {
  const [i18n, setI18n] = useState<I18n | null>(null)
  const onError = useRef<ErrorHandler['current']>(() => {})
  const [queries] = useState(() => {
    const report = (error: unknown) => onError.current(error)
    return new QueryClient({
      queryCache: new QueryCache({ onError: report }),
      mutationCache: new MutationCache({ onError: report }),
      defaultOptions: { queries: { retry }, mutations: { retry: false } },
    })
  })
  useEffect(() => {
    void loadState()
      .then(({ language }) => createI18n(initialLocale(language)))
      .then(setI18n)
  }, [])
  useEffect(() => () => queries.clear(), [queries])
  if (!i18n) return null
  return (
    <SafeAreaProvider>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={queries}>
          {server ? (
            <Workshop server={server} queries={queries} onError={onError} />
          ) : (
            <MissingServer />
          )}
        </QueryClientProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  )
}
