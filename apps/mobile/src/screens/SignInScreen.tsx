import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  maxDeviceNameLength,
  maxEmailLength,
  maxPasswordLength,
} from '@promethee/api-client'
import type { DeviceSignIn } from '@promethee/api-client'
import { Body, Button, Field, Panel, RequestError } from '../components/ui'
import { useExclusive } from '../exclusive'

/** Account sign-in that gives this device its own revocable key. */
export function SignInScreen({
  onSignIn,
}: {
  onSignIn: (payload: DeviceSignIn) => Promise<void>
}) {
  const { t } = useTranslation(['mobile', 'auth'])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [deviceName, setDeviceName] = useState(() => t('defaultDeviceName'))
  const signIn = useExclusive(
    useMutation({
      mutationFn: onSignIn,
      onError: () => setPassword(''),
    }),
  )
  return (
    <Panel>
      <Body muted>{t('signInHelp')}</Body>
      {signIn.isError && <RequestError error={signIn.error} />}
      <Field
        label={t('auth:email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        maxLength={maxEmailLength}
      />
      <Field
        label={t('auth:password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        maxLength={maxPasswordLength}
      />
      <Field
        label={t('deviceName')}
        value={deviceName}
        onChangeText={setDeviceName}
        maxLength={maxDeviceNameLength}
      />
      <Button
        label={t(signIn.busy ? 'auth:signingIn' : 'auth:signIn')}
        disabled={signIn.busy || !email || !password || !deviceName.trim()}
        onPress={() => signIn.run({ email, password, deviceName })}
      />
    </Panel>
  )
}
