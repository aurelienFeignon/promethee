import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { i18n as I18n } from 'i18next'
import { I18nextProvider, useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import {
  MutationCache,
  QueryCache,
  QueryClient,
  useQueryClient,
} from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createI18n, resolveLocale } from '@promethee/i18n'
import {
  Body,
  Button,
  Message,
  Panel,
  RequestError,
  Screen,
} from './components/ui'
import { configuredServer } from './config'
import { initialLocale, useChangeLanguage } from './i18n'
import type { MobileClient } from './api'
import { useAppFocus } from './focus'
import { createNetworkStatus, Network, OfflineNotice } from './network'
import { useNavigator } from './navigation'
import { createOfflineCache } from './offline'
import type { OfflineCache } from './offline'
import { routeEntry } from './routes'
import { AccessScreen } from './screens/AccessScreen'
import { EmergencyScreen } from './screens/HelpScreens'
import { SignInScreen } from './screens/SignInScreen'
import { profileKey, useProfile, useSession } from './session/useSession'
import { space, ThemeChoice, useThemeState } from './theme'
import { loadState } from './storage'

type ErrorHandler = { current: (error: unknown) => void }

/** Page frame with the language switch, shared by every step. */
function Page({
  title,
  children,
  onRefresh,
}: {
  title: string
  children: ReactNode
  onRefresh?: () => Promise<unknown>
}) {
  const changeLanguage = useChangeLanguage()
  return (
    <Screen title={title} onRefresh={onRefresh} onLanguage={changeLanguage}>
      {children}
    </Screen>
  )
}

function Workshop({
  server,
  queries,
  onError,
  cache,
}: {
  server: string
  queries: QueryClient
  onError: ErrorHandler
  cache: OfflineCache
}) {
  const { t, i18n } = useTranslation(['mobile', 'errors', 'common'])
  const network = useContext(Network)!
  /** « Urgences » opened before the workshop is reached. */
  const [emergency, setEmergency] = useState(false)
  const session = useSession(
    server,
    () => resolveLocale(i18n.resolvedLanguage),
    { cache, network },
  )
  // Any request may find the Access pass or the device key ended.
  useEffect(() => {
    onError.current = (error) => void session.handleError(error, queries)
  })

  const { phase } = session
  // The emergency page needs neither the network, nor Access, nor an
  // account: it is in reach while the workshop is not.
  const outside = phase.name === 'access' || phase.name === 'unreachable'
  if (outside && emergency)
    return (
      <Page title={t('assistant:emergencyTitle')}>
        <Button
          variant="outlined"
          label={t('back')}
          onPress={() => setEmergency(false)}
        />
        <EmergencyScreen />
      </Page>
    )
  const emergencyLink = (
    <Button
      variant="text"
      tone="error"
      label={t('assistant:emergencyLink')}
      onPress={() => setEmergency(true)}
    />
  )
  switch (phase.name) {
    case 'loading':
      return (
        <Page title={t('common:workshop')}>
          <Message busy>{t('loading')}</Message>
        </Page>
      )
    case 'access':
      return (
        <Page title={t('accessTitle')}>
          {emergencyLink}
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
            {emergencyLink}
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
          cache={cache}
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
  cache,
  onSignOut,
}: {
  client: MobileClient
  server: string
  cache: OfflineCache
  onSignOut: () => Promise<void>
}) {
  const { t } = useTranslation(['mobile', 'common', 'navigation'])
  const queries = useQueryClient()
  const { route, navigate, back, canGoBack } = useNavigator()
  const profile = useProfile(client)
  // The reads of this account may now be kept on the phone.
  const userId = profile.data?.id
  useEffect(() => {
    if (userId) cache.claim(userId, queries).catch(() => undefined)
  }, [cache, queries, userId])
  // Sent back in the foreground while offline, outside the cache: a failed
  // read of the profile would turn home into its error.
  const probe = useCallback(() => client.getInfo(), [client])
  const learner = profile.data && { client, userId: profile.data.id }
  const entry = routeEntry(route)
  return (
    <Page
      key={entry.key(route)}
      title={t(entry.title)}
      // Pulling down reloads what the screen shows, published content too,
      // but not the profile of the session, save on the assistant: there it
      // tells a child whether its assistant is open.
      onRefresh={() =>
        queries.refetchQueries(
          {
            type: 'active',
            predicate: ({ queryKey }) =>
              queryKey[0] !== profileKey[0] || route.name === 'assistant',
          },
          { throwOnError: false },
        )
      }
    >
      <OfflineNotice probe={probe} />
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
      {entry.render(route, { server, navigate, onSignOut, profile, learner })}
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
  const { choice: theme, restore: restoreTheme } = useThemeState()
  const onError = useRef<ErrorHandler['current']>(() => {})
  const [network] = useState(createNetworkStatus)
  const [cache] = useState(() => createOfflineCache())
  const [queries] = useState(() => {
    const report = (error: unknown) => onError.current(error)
    const client = new QueryClient({
      queryCache: new QueryCache({ onError: report }),
      mutationCache: new MutationCache({ onError: report }),
      defaultOptions: {
        // Coming back to the foreground reloads only the queries that ask
        // for it (the projects): a lesson keeps what it shows.
        queries: { retry, refetchOnWindowFocus: false },
        mutations: { retry: false },
      },
    })
    network.watch(client)
    return client
  })
  useEffect(() => {
    void loadState()
      .then(({ language, theme: stored }) => {
        restoreTheme(stored)
        return createI18n(initialLocale(language))
      })
      .then(setI18n)
  }, [restoreTheme])
  // Closing the app keeps the reads written on the phone.
  useEffect(
    () => () => {
      cache.stop()
      queries.clear()
    },
    [cache, queries],
  )
  // Android may end the app once in the background: write the reads now.
  useAppFocus(
    useCallback(
      () => void cache.flush(queries).catch(() => undefined),
      [cache, queries],
    ),
  )
  if (!i18n) return null
  return (
    <SafeAreaProvider>
      <I18nextProvider i18n={i18n}>
        <ThemeChoice.Provider value={theme}>
          <Network.Provider value={network}>
            <PersistQueryClientProvider
              client={queries}
              persistOptions={cache.options}
              onSuccess={() => cache.restored(queries)}
              onError={() => cache.restored(queries)}
            >
              {server ? (
                <Workshop
                  server={server}
                  queries={queries}
                  onError={onError}
                  cache={cache}
                />
              ) : (
                <MissingServer />
              )}
            </PersistQueryClientProvider>
          </Network.Provider>
        </ThemeChoice.Provider>
      </I18nextProvider>
    </SafeAreaProvider>
  )
}
