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
import { Body, Button, Message, Panel } from '../components/ui'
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
  const [state, setState] = useState<'login' | 'checking' | 'failed'>('login')
  const [failure, setFailure] = useState<string | null>(null)
  return (
    <>
      <Panel>
        {expired && (
          <Message tone="error">{t('errors:ACCESS_REQUIRED')}</Message>
        )}
        <Body muted>{t('accessHelp')}</Body>
      </Panel>
      {state === 'login' && (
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
              setState('checking')
              onPassed(message.token).catch((error: unknown) => {
                setFailure(error instanceof ApiError ? error.code : null)
                setState('failed')
              })
            }}
          />
        </View>
      )}
      {state === 'checking' && <Message>{t('accessChecking')}</Message>}
      {state === 'failed' && (
        <Message tone="error">
          {failure && failure !== 'ACCESS_REQUIRED'
            ? t(`errors:${failure}`)
            : t('accessFailed')}
        </Message>
      )}
      {state === 'failed' && (
        <Button
          label={t('accessRetry')}
          onPress={() => {
            setAttempt((value) => value + 1)
            setFailure(null)
            setState('login')
          }}
        />
      )}
    </>
  )
}
