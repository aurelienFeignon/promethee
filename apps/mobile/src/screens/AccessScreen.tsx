import { useState } from 'react'
import { View } from 'react-native'
import { WebView } from 'react-native-webview'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@promethee/api-client'
import {
  accessCookieScript,
  accessProbeUrl,
  readAccessMessage,
} from '../access'
import { Body, Button, Message, Panel, RequestError } from '../components/ui'
import { radius } from '../theme'

/**
 * Cloudflare Access login in a WebView, as in the browser. When the page
 * of the API loads, the token is handed to the session, which checks it.
 */
export function AccessScreen({
  server,
  expired,
  onPassed,
}: {
  server: string
  expired: boolean
  onPassed: (token: string | null) => Promise<void>
}) {
  const { t } = useTranslation(['mobile', 'errors'])
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<
    | { name: 'login' }
    | { name: 'checking' }
    | { name: 'failed'; error: ApiError | null }
  >({ name: 'login' })
  return (
    <>
      <Panel>
        {expired && (
          <Message tone="error">{t('errors:ACCESS_REQUIRED')}</Message>
        )}
        <Body muted>{t('accessHelp')}</Body>
      </Panel>
      {state.name === 'login' && (
        <View
          style={{ height: 560, borderRadius: radius.card, overflow: 'hidden' }}
        >
          <WebView
            key={attempt}
            testID="access-webview"
            source={{ uri: accessProbeUrl(server) }}
            injectedJavaScript={accessCookieScript(server)}
            originWhitelist={['https://*', 'http://*']}
            setSupportMultipleWindows={false}
            nestedScrollEnabled
            onMessage={(event) => {
              const message = readAccessMessage(
                event.nativeEvent.data,
                event.nativeEvent.url,
                server,
              )
              if (!message) return
              setState({ name: 'checking' })
              onPassed(message.token).catch((error: unknown) =>
                setState({
                  name: 'failed',
                  error: error instanceof ApiError ? error : null,
                }),
              )
            }}
          />
        </View>
      )}
      {state.name === 'checking' && (
        <Message busy>{t('accessChecking')}</Message>
      )}
      {state.name === 'failed' && (
        <>
          {state.error && state.error.code !== 'ACCESS_REQUIRED' ? (
            <RequestError error={state.error} />
          ) : (
            <Message tone="error">{t('accessFailed')}</Message>
          )}
          <Button
            label={t('accessRetry')}
            onPress={() => {
              setAttempt((value) => value + 1)
              setState({ name: 'login' })
            }}
          />
        </>
      )}
    </>
  )
}
