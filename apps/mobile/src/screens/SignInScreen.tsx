import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  errorCode,
  maxDeviceNameLength,
  maxEmailLength,
  maxPasswordLength,
} from '@promethee/api-client'
import type { DeviceSignIn } from '@promethee/api-client'
import { Body, Button, Field, Panel, RequestError } from '../components/ui'
import { useExclusive } from '../exclusive'

/**
 * Account sign-in that gives this device its own revocable key. A child
 * signs in by its identifier; its device needs a linked parent's email
 * and password too, asked once the API requires them.
 */
export function SignInScreen({
  onSignIn,
}: {
  onSignIn: (payload: DeviceSignIn) => Promise<void>
}) {
  const { t } = useTranslation(['mobile', 'auth'])
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [deviceName, setDeviceName] = useState(() => t('defaultDeviceName'))
  const [guardian, setGuardian] = useState<{
    email: string
    password: string
  } | null>(null)
  const signIn = useExclusive(
    useMutation({
      mutationFn: onSignIn,
      onError: (error) => {
        setPassword('')
        if (errorCode(error) === 'GUARDIAN_REQUIRED')
          setGuardian((current) => ({
            email: current?.email ?? '',
            password: '',
          }))
        else setGuardian((current) => current && { ...current, password: '' })
      },
    }),
  )
  const byEmail = identifier.includes('@')
  const payload = (): DeviceSignIn => ({
    ...(byEmail ? { email: identifier } : { username: identifier }),
    password,
    deviceName,
    ...(guardian && !byEmail && { guardian }),
  })
  const guardianReady =
    !guardian || byEmail || (guardian.email && guardian.password)
  return (
    <Panel>
      <Body muted>{t('signInHelp')}</Body>
      {signIn.isError && <RequestError error={signIn.error} />}
      <Field
        label={t('auth:email')}
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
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
      {guardian && !byEmail && (
        <>
          <Body>{t('guardianHelp')}</Body>
          <Field
            label={t('guardianEmail')}
            value={guardian.email}
            onChangeText={(email) => setGuardian({ ...guardian, email })}
            autoCapitalize="none"
            autoComplete="off"
            keyboardType="email-address"
            maxLength={maxEmailLength}
          />
          <Field
            label={t('guardianPassword')}
            value={guardian.password}
            onChangeText={(value) =>
              setGuardian({ ...guardian, password: value })
            }
            secureTextEntry
            autoComplete="off"
            maxLength={maxPasswordLength}
          />
        </>
      )}
      <Button
        label={t(signIn.busy ? 'auth:signingIn' : 'auth:signIn')}
        disabled={
          signIn.busy ||
          !identifier ||
          !password ||
          !deviceName.trim() ||
          !guardianReady
        }
        onPress={() => signIn.run(payload())}
      />
    </Panel>
  )
}
