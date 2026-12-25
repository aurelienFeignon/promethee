import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  errorCode,
  signInIdentifier,
  maxDeviceNameLength,
  maxEmailLength,
  maxPasswordLength,
} from '@promethee/api-client'
import type { DeviceSignIn } from '@promethee/api-client'
import { Body, Button, Field, Panel, RequestError } from '../components/ui'
import { useExclusive } from '../exclusive'

/**
 * Account sign-in that gives this device its own revocable key. A child
 * signs in by its identifier, or by the email a former learner kept; its
 * device needs a linked parent's email and password too, asked once the
 * API requires them.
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
  const payload = (): DeviceSignIn => ({
    ...signInIdentifier(identifier),
    password,
    deviceName,
    ...(guardian && { guardian }),
  })
  const guardianReady = !guardian || (guardian.email && guardian.password)
  return (
    <Panel>
      <Body muted>{t('signInHelp')}</Body>
      {signIn.isError && <RequestError error={signIn.error} />}
      <Field
        label={t('auth:email')}
        value={identifier}
        onChangeText={(value) => {
          setIdentifier(value)
          // The parent fields belong to the account that asked for them.
          setGuardian(null)
        }}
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
      {guardian && (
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
