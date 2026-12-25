import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  credentialsKey,
  errorCode,
  maxCredentialLabelLength,
  maxProviderKeyLength,
} from '@promethee/api-client'
import type { ProviderCredential } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useApiClient } from '../../api'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { raisedSx } from '../../theme'
import { ReconfirmDialog } from './ReconfirmDialog'

type Fields = { label: string; apiKey: string }
const empty: Fields = { label: '', apiKey: '' }

/** Label and key of a provider key; the key is a password field. */
function KeyFields({
  idPrefix,
  fields,
  onChange,
}: {
  idPrefix: string
  fields: Fields
  onChange: (fields: Fields) => void
}) {
  const { t } = useTranslation('accounts')
  return (
    <>
      <TextField
        id={`${idPrefix}-label`}
        label={t('keyLabel')}
        value={fields.label}
        onChange={(event) => onChange({ ...fields, label: event.target.value })}
        required
        autoComplete="off"
        slotProps={{ htmlInput: { maxLength: maxCredentialLabelLength } }}
      />
      <TextField
        id={`${idPrefix}-secret`}
        label={t('keySecret')}
        helperText={t('keySecretHelp')}
        type="password"
        value={fields.apiKey}
        onChange={(event) =>
          onChange({ ...fields, apiKey: event.target.value })
        }
        required
        // Neither saved nor suggested by the browser.
        autoComplete="new-password"
        slotProps={{
          htmlInput: { maxLength: maxProviderKeyLength, spellCheck: false },
        }}
      />
    </>
  )
}

/**
 * « Assistant: provider keys » of an adult (ADR 0006, T2): the keys,
 * never shown again once saved, their addition after a check with the
 * provider, their replacement and their deletion. Saving asks for the
 * password again; deleting never does.
 */
export function CredentialsPage({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation(['accounts', 'errors'])
  const language = resolveLocale(i18n.resolvedLanguage)
  const client = useApiClient()
  const queryClient = useQueryClient()
  const queryKey = credentialsKey(userId)
  const info = useQuery({
    queryKey: ['info', language],
    queryFn: ({ signal }) => client.getInfo(signal),
    retry: false,
  })
  const credentials = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.listCredentials(signal),
  })
  const available = info.data?.aiAvailable === true
  const [fields, setFields] = useState(empty)
  const [replacing, setReplacing] = useState<ProviderCredential | null>(null)
  const [replacement, setReplacement] = useState(empty)
  const [deleting, setDeleting] = useState<ProviderCredential | null>(null)
  /** The save the password unlocks, retried once it is confirmed. */
  const [waiting, setWaiting] = useState<(() => void) | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey })
  // A save refused for want of a reconfirmation waits for the password.
  const onSaveError = (error: unknown, retry: () => void) => {
    if (errorCode(error) === 'REAUTH_REQUIRED') setWaiting(() => retry)
  }

  const add = useMutation({
    mutationFn: (values: Fields) =>
      client.addCredential({ provider: 'ANTHROPIC', ...values }),
    onSuccess: (created) => {
      setFields(empty)
      setNotice(t('keyAdded', { label: created.label }))
      return refresh()
    },
    onError: (error, values) => onSaveError(error, () => add.mutate(values)),
  })
  const replace = useMutation({
    mutationFn: ({ id, values }: { id: string; values: Fields }) =>
      client.replaceCredential(id, values),
    onSuccess: (replaced) => {
      setReplacing(null)
      setReplacement(empty)
      setNotice(t('keyReplaced', { label: replaced.label }))
      return refresh()
    },
    onError: (error, variables) =>
      onSaveError(error, () => replace.mutate(variables)),
  })
  const remove = useMutation({
    mutationFn: async (credential: ProviderCredential) => {
      await client.deleteCredential(credential.id)
      return credential
    },
    onSuccess: (credential) => {
      setDeleting(null)
      setNotice(t('keyDeleted', { label: credential.label }))
    },
    // A key already deleted elsewhere is gone too: refresh either way.
    onSettled: refresh,
  })
  const failure = (error: unknown) =>
    error && errorCode(error) !== 'REAUTH_REQUIRED' ? (
      <Alert severity="error">{t(`errors:${errorCode(error)}`)}</Alert>
    ) : null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    add.mutate(fields)
  }

  return (
    <Stack component="main" spacing={4}>
      <PageHeading title={t('keysTitle')} summary={t('keysHelp')} />
      {info.isSuccess && !available && (
        <Alert severity="info">{t('keysUnavailable')}</Alert>
      )}
      {notice && <Typography role="status">{notice}</Typography>}
      {available && (
        <SurfacePanel>
          <Stack component="form" spacing={3} onSubmit={submit}>
            <Typography component="h2" variant="h6">
              {t('keyAddTitle')}
            </Typography>
            <Typography color="text.secondary">
              {t('keyProvider', { provider: t('provider_ANTHROPIC') })}
            </Typography>
            <Alert severity="warning">{t('keysAdvice')}</Alert>
            {failure(add.error)}
            <KeyFields
              idPrefix="new-key"
              fields={fields}
              onChange={setFields}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={add.isPending}
              sx={{ alignSelf: 'flex-start' }}
            >
              {t(add.isPending ? 'keyChecking' : 'keyAdd')}
            </Button>
          </Stack>
        </SurfacePanel>
      )}
      <QueryState
        loading={credentials.isPending}
        loadingText={t('keysLoading')}
        error={credentials.error}
        fetching={credentials.isFetching}
        retry={() => void credentials.refetch()}
      />
      {credentials.data?.length === 0 && (
        <Typography color="text.secondary">{t('keysEmpty')}</Typography>
      )}
      {failure(remove.error)}
      {credentials.data && credentials.data.length > 0 && (
        <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
          {credentials.data.map((credential) => (
            <Box
              component="li"
              key={credential.id}
              sx={{ ...raisedSx, listStyle: 'none', p: 3 }}
            >
              <Stack spacing={2}>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {credential.label}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t(`provider_${credential.provider}`)} ·{' '}
                  {t('keyDates', {
                    added: new Date(credential.createdAt),
                    verified: new Date(credential.verifiedAt),
                  })}
                </Typography>
                <Stack
                  direction="row"
                  spacing={2}
                  useFlexGap
                  sx={{ flexWrap: 'wrap' }}
                >
                  {available && (
                    <Button
                      variant="outlined"
                      aria-label={t('keyReplaceNamed', {
                        label: credential.label,
                      })}
                      onClick={() => {
                        replace.reset()
                        setReplacement({ label: credential.label, apiKey: '' })
                        setReplacing(credential)
                      }}
                    >
                      {t('keyReplace')}
                    </Button>
                  )}
                  <Button
                    variant="outlined"
                    color="error"
                    aria-label={t('keyDeleteNamed', {
                      label: credential.label,
                    })}
                    onClick={() => {
                      remove.reset()
                      setDeleting(credential)
                    }}
                  >
                    {t('keyDelete')}
                  </Button>
                </Stack>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}

      {replacing && (
        <ReplaceDialog
          credential={replacing}
          fields={replacement}
          onChange={setReplacement}
          pending={replace.isPending}
          error={failure(replace.error)}
          onCancel={() => {
            setReplacing(null)
            setReplacement(empty)
          }}
          onSubmit={() => {
            setNotice(null)
            replace.mutate({ id: replacing.id, values: replacement })
          }}
        />
      )}
      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {t('keyDeleteTitle', { label: deleting?.label ?? '' })}
        </DialogTitle>
        <DialogContent>
          <Typography>{t('keyDeleteHelp')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>{t('cancel')}</Button>
          <Button
            color="error"
            variant="contained"
            disabled={remove.isPending}
            onClick={() => deleting && remove.mutate(deleting)}
          >
            {t('keyDelete')}
          </Button>
        </DialogActions>
      </Dialog>
      <ReconfirmDialog
        open={waiting !== null}
        id="reconfirm-keys"
        help={t('keyReconfirmHelp')}
        onCancel={() => setWaiting(null)}
        onConfirmed={() => {
          setWaiting(null)
          waiting?.()
        }}
      />
    </Stack>
  )
}

function ReplaceDialog({
  credential,
  fields,
  onChange,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  credential: ProviderCredential
  fields: Fields
  onChange: (fields: Fields) => void
  pending: boolean
  error: ReactNode
  onCancel: () => void
  onSubmit: () => void
}) {
  const { t } = useTranslation('accounts')
  const titleId = useId()
  return (
    <Dialog
      open
      onClose={onCancel}
      fullWidth
      maxWidth="xs"
      aria-labelledby={titleId}
    >
      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <DialogTitle id={titleId}>
          {t('keyReplaceTitle', { label: credential.label })}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {error}
            <KeyFields
              idPrefix="replace-key"
              fields={fields}
              onChange={onChange}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onCancel}>{t('cancel')}</Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {t(pending ? 'keyChecking' : 'keyReplace')}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
