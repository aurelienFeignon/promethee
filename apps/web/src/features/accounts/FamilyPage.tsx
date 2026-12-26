import { useState } from 'react'
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import {
  childrenKey,
  errorCode,
  journalKey,
  printLaunchesKey,
} from '@promethee/api-client'
import type { Child } from '@promethee/api-client'
import { useApiClient } from '../../api'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { raisedSx } from '../../theme'
import { BirthFields, type BirthValues } from './BirthFields'
import { JournalList, PrintLaunchList } from './JournalList'
import { AssistantGrantPanel } from './AssistantGrantPanel'
import { ParentCodePanel } from './ParentCodePanel'
import { PrivilegesPanel } from './PrivilegesPanel'

/**
 * A parent's family page: claim a child with its code, then, per child,
 * its features, assistant, birth month, second parent, devices and
 * journal; and the adult's parent code.
 */
export function FamilyPage({ userId }: { userId: string }) {
  const { t } = useTranslation(['accounts', 'errors'])
  const queryClient = useQueryClient()
  const client = useApiClient()
  const children = useQuery({
    queryKey: childrenKey(userId),
    queryFn: ({ signal }) => client.listChildren(signal),
  })
  const [code, setCode] = useState('')
  const claim = useMutation({
    mutationFn: () => client.claimInvitation(code),
    onSuccess: () => {
      setCode('')
      return queryClient.invalidateQueries({ queryKey: childrenKey(userId) })
    },
  })

  return (
    <Stack component="main" spacing={4}>
      <PageHeading title={t('familyTitle')} summary={t('familyHelp')} />
      <SurfacePanel>
        <Stack
          component="form"
          spacing={3}
          onSubmit={(event) => {
            event.preventDefault()
            claim.mutate()
          }}
        >
          <Typography component="h2" variant="h6">
            {t('claimTitle')}
          </Typography>
          <Typography color="text.secondary">{t('claimHelp')}</Typography>
          {claim.isError && (
            <Alert severity="error">
              {t(`errors:${errorCode(claim.error)}`)}
            </Alert>
          )}
          {claim.isSuccess && (
            <Alert severity="success">
              {t('claimed', { name: claim.data.displayName })}
            </Alert>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              id="invitation-code"
              label={t('invitationCode')}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              autoComplete="off"
              slotProps={{
                htmlInput: { maxLength: 16, autoCapitalize: 'characters' },
              }}
              sx={{ flex: 1 }}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={claim.isPending}
            >
              {t(claim.isPending ? 'claiming' : 'claim')}
            </Button>
          </Stack>
        </Stack>
      </SurfacePanel>
      <ParentCodePanel userId={userId} />
      <QueryState
        loading={children.isPending}
        loadingText={t('childrenLoading')}
        error={children.error}
        fetching={children.isFetching}
        retry={() => void children.refetch()}
      />
      {children.data?.length === 0 && (
        <Typography color="text.secondary">{t('childrenEmpty')}</Typography>
      )}
      {children.data?.map((child) => (
        <ChildCard key={child.id} child={child} userId={userId} />
      ))}
    </Stack>
  )
}

function ChildCard({ child, userId }: { child: Child; userId: string }) {
  const { t, i18n } = useTranslation(['accounts', 'errors'])
  const names = new Intl.ListFormat(i18n.resolvedLanguage).format(
    child.guardians.map(({ displayName }) => displayName),
  )
  const client = useApiClient()
  return (
    <SurfacePanel>
      <Stack component="section" spacing={4} aria-label={child.displayName}>
        <Stack spacing={1}>
          <Typography component="h2" variant="h5">
            {child.displayName}
          </Typography>
          <Typography color="text.secondary">
            {child.username} ·{' '}
            {child.age === null
              ? t('childAgeUnknown')
              : t('childAge', { age: child.age })}
          </Typography>
          <Typography color="text.secondary">
            {t('guardians', { names })}
          </Typography>
        </Stack>
        <PrivilegesPanel child={child} userId={userId} />
        <AssistantGrantPanel child={child} userId={userId} />
        <BirthForm child={child} userId={userId} />
        {child.guardians.length < 2 && <SecondGuardian child={child} />}
        <ChildDevices child={child} />
        <Stack spacing={2}>
          <Typography component="h3" variant="h6">
            {t('journalTitle')}
          </Typography>
          <JournalList
            queryKey={journalKey(userId, child.id)}
            load={(page, signal) =>
              client.getChildJournal(child.id, page, signal)
            }
          />
        </Stack>
        <Stack spacing={2}>
          <Typography component="h3" variant="h6">
            {t('printLaunchesTitle')}
          </Typography>
          <PrintLaunchList
            queryKey={printLaunchesKey(userId, child.id)}
            load={(page, signal) =>
              client.getChildPrintLaunches(child.id, page, signal)
            }
          />
        </Stack>
      </Stack>
    </SurfacePanel>
  )
}

function BirthForm({ child, userId }: { child: Child; userId: string }) {
  const { t } = useTranslation(['accounts', 'errors'])
  const queryClient = useQueryClient()
  const client = useApiClient()
  const form = useForm<BirthValues>({ defaultValues: { year: '', month: '' } })
  const save = useMutation({
    mutationFn: (values: BirthValues) =>
      client.setChildBirth(child.id, {
        year: Number(values.year),
        month: Number(values.month),
      }),
    onSuccess: (updated) =>
      queryClient.setQueryData<Child[]>(childrenKey(userId), (children) =>
        children?.map((each) => (each.id === updated.id ? updated : each)),
      ),
  })
  return (
    <Stack
      component="form"
      spacing={2}
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
    >
      <Typography component="h3" variant="h6">
        {t('birthTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('birthHelp')}
      </Typography>
      {save.isError && (
        <Alert severity="error">{t(`errors:${errorCode(save.error)}`)}</Alert>
      )}
      {save.isSuccess && (
        <Typography role="status">{t('birthSaved')}</Typography>
      )}
      <BirthFields register={form.register} idPrefix={`birth-${child.id}`} />
      <Button
        type="submit"
        variant="outlined"
        sx={{ alignSelf: 'flex-start' }}
        disabled={save.isPending}
      >
        {t('saveBirth')}
      </Button>
    </Stack>
  )
}

function SecondGuardian({ child }: { child: Child }) {
  const { t } = useTranslation(['accounts', 'errors'])
  const client = useApiClient()
  const invite = useMutation({
    mutationFn: () => client.inviteGuardian(child.id),
  })
  return (
    <Stack spacing={2}>
      <Typography component="h3" variant="h6">
        {t('secondGuardianTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('secondGuardianHelp')}
      </Typography>
      {invite.data && (
        <Stack role="status" spacing={1}>
          <Typography variant="h6">
            {t('code', { code: invite.data.code })}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('codeExpires', { at: new Date(invite.data.expiresAt) })}
          </Typography>
        </Stack>
      )}
      {invite.isError && (
        <Alert severity="error">{t(`errors:${errorCode(invite.error)}`)}</Alert>
      )}
      <Button
        variant="outlined"
        sx={{ alignSelf: 'flex-start' }}
        disabled={invite.isPending}
        onClick={() => invite.mutate()}
      >
        {t('inviteGuardian')}
      </Button>
    </Stack>
  )
}

function ChildDevices({ child }: { child: Child }) {
  const { t } = useTranslation(['accounts', 'auth', 'errors'])
  const queryClient = useQueryClient()
  const client = useApiClient()
  const queryKey = ['child-devices', child.id]
  const devices = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.listChildDevices(child.id, signal),
  })
  const revoke = useMutation({
    mutationFn: (id: string) => client.revokeChildDevice(child.id, id),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })
  return (
    <Stack spacing={2}>
      <Typography component="h3" variant="h6">
        {t('childDevicesTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('childDevicesHelp')}
      </Typography>
      <QueryState
        error={devices.error}
        fetching={devices.isFetching}
        retry={() => void devices.refetch()}
      />
      {revoke.isError && (
        <Alert severity="error">{t(`errors:${errorCode(revoke.error)}`)}</Alert>
      )}
      {devices.data?.length === 0 && (
        <Typography color="text.secondary">{t('auth:devicesEmpty')}</Typography>
      )}
      {devices.data && devices.data.length > 0 && (
        <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
          {devices.data.map((device) => (
            <Box
              component="li"
              key={device.id}
              sx={{ ...raisedSx, listStyle: 'none', p: 2 }}
            >
              <Stack
                direction="row"
                spacing={2}
                sx={{ alignItems: 'center', justifyContent: 'space-between' }}
              >
                <Typography sx={{ overflowWrap: 'anywhere' }}>
                  {device.name}
                </Typography>
                <Button
                  color="error"
                  aria-label={t('auth:revokeDevice', { name: device.name })}
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(device.id)}
                >
                  {t('auth:revoke')}
                </Button>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
