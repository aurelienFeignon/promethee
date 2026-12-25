import { useState } from 'react'
import {
  Alert,
  Button,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorCode } from '@promethee/api-client'
import type { Profile, Role } from '@promethee/api-client'
import { useApiClient } from '../../api'
import { SurfacePanel } from '../../components/SurfacePanel'
import { BirthFields, type BirthValues } from './BirthFields'

type Values = BirthValues & {
  email: string
  username: string
  displayName: string
  password: string
}

/**
 * Public sign-up of an adult or a child (ADR 0003, 25/12/2026): the adult
 * waits for the operator, without a session, and learns nothing of the
 * address; the child waits for a parent who claims it.
 */
export function SignUpForm({
  onSignedUp,
  onCancel,
}: {
  /** The child's profile, its session open; null for an adult's request. */
  onSignedUp: (profile: Profile | null) => void
  onCancel: () => void
}) {
  const { t } = useTranslation(['accounts', 'errors'])
  const [role, setRole] = useState<Role>('PARENT')
  const [error, setError] = useState<string | null>(null)
  const client = useApiClient()
  const form = useForm<Values>({
    defaultValues: { year: '', month: '' },
  })
  const field = (name: keyof Values) => {
    const { ref, ...input } = form.register(name)
    return { ...input, inputRef: ref, id: `signup-${name}` }
  }
  const submit = form.handleSubmit(async (values) => {
    setError(null)
    try {
      const profile = await client.signUp(
        role === 'PARENT'
          ? {
              role,
              email: values.email,
              displayName: values.displayName,
              password: values.password,
            }
          : {
              role,
              username: values.username,
              displayName: values.displayName,
              password: values.password,
              birth: { year: Number(values.year), month: Number(values.month) },
            },
      )
      onSignedUp(profile)
    } catch (reason) {
      form.resetField('password')
      setError(errorCode(reason))
    }
  })

  return (
    <SurfacePanel>
      <Stack component="form" spacing={4} onSubmit={submit}>
        <Typography component="h2" variant="h5">
          {t('signUpTitle')}
        </Typography>
        <Typography color="text.secondary">{t('signUpHelp')}</Typography>
        <ToggleButtonGroup
          exclusive
          value={role}
          aria-label={t('accountType')}
          onChange={(_event, value: Role | null) => value && setRole(value)}
        >
          {(['PARENT', 'CHILD'] as const).map((value) => (
            <ToggleButton key={value} value={value} sx={{ flex: 1 }}>
              {t(`type${value}`)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {error && <Alert severity="error">{t(`errors:${error}`)}</Alert>}
        {role === 'PARENT' ? (
          <TextField
            {...field('email')}
            type="email"
            label={t('email')}
            autoComplete="email"
            required
            slotProps={{ htmlInput: { maxLength: 254 } }}
          />
        ) : (
          <TextField
            {...field('username')}
            label={t('username')}
            helperText={t('usernameHelp')}
            autoComplete="username"
            required
            slotProps={{
              htmlInput: {
                maxLength: 32,
                autoCapitalize: 'none',
              },
            }}
          />
        )}
        <TextField
          {...field('displayName')}
          label={t('displayName')}
          autoComplete="given-name"
          required
          slotProps={{ htmlInput: { maxLength: 64 } }}
        />
        <TextField
          {...field('password')}
          type="password"
          label={t('newPassword')}
          helperText={t('newPasswordHelp')}
          autoComplete="new-password"
          required
          slotProps={{ htmlInput: { minLength: 12, maxLength: 256 } }}
        />
        {role === 'CHILD' && <BirthFields register={form.register} />}
        <Button
          type="submit"
          variant="contained"
          disabled={form.formState.isSubmitting}
        >
          {t(form.formState.isSubmitting ? 'signingUp' : 'signUp')}
        </Button>
        <Button onClick={onCancel}>{t('haveAccount')}</Button>
      </Stack>
    </SurfacePanel>
  )
}
