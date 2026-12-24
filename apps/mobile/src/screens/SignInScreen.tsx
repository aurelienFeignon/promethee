import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@promethee/api-client'
import type { DeviceSignIn } from '@promethee/api-client'
import { Body, Button, Field, Message, Panel } from '../components/ui'

/** Account sign-in that gives this device its own revocable key. */
export function SignInScreen({
  onSignIn,
}: {
  onSignIn: (payload: DeviceSignIn) => Promise<void>
}) {
  const { t } = useTranslation(['mobile', 'auth', 'errors'])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [deviceName, setDeviceName] = useState(() => t('defaultDeviceName'))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  return (
    <Panel>
      <Body muted>{t('signInHelp')}</Body>
      {error && (
        <Message tone="error">
          {t(`errors:${error.code}`, { ...error.params })}
        </Message>
      )}
      <Field
        label={t('auth:email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        maxLength={254}
      />
      <Field
        label={t('auth:password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        maxLength={256}
      />
      <Field
        label={t('deviceName')}
        value={deviceName}
        onChangeText={setDeviceName}
        maxLength={64}
      />
      <Button
        label={t(pending ? 'auth:signingIn' : 'auth:signIn')}
        disabled={pending || !email || !password || !deviceName.trim()}
        onPress={() => {
          setPending(true)
          setError(null)
          onSignIn({ email, password, deviceName })
            .catch((reason: unknown) => {
              setPassword('')
              setError(
                reason instanceof ApiError
                  ? reason
                  : new ApiError('INTERNAL_ERROR'),
              )
            })
            .finally(() => setPending(false))
        }}
      />
    </Panel>
  )
}
