import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  assistantTiers,
  createApiClient,
  errorCode,
  featureEnabled,
  featureRequirements,
  workshopFeatures,
} from '@promethee/api-client'
import type {
  Child,
  PrivilegeChanges,
  PrivilegeCode,
  WorkshopFeature,
} from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { raisedSx } from '../../theme'

export const childrenKey = (userId: string) => ['children', userId] as const

/** The feature whose main switch holds `code`. */
const featureOf = (code: string) =>
  workshopFeatures.find((feature) =>
    (feature.codes as readonly string[]).includes(code),
  )

/**
 * One switch per workshop feature, plus its optional extras. Opening a
 * feature asks the parent's password, valid 10 minutes; closing never
 * does. The assistant tiers are shown, closed (ADR 0003, 0006).
 */
export function PrivilegesPanel({
  child,
  userId,
}: {
  child: Child
  userId: string
}) {
  const { t, i18n } = useTranslation(['accounts', 'errors'])
  const queryClient = useQueryClient()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const [waiting, setWaiting] = useState<PrivilegeChanges | null>(null)
  const [password, setPassword] = useState('')
  const held = new Set<string>(child.privileges.map(({ code }) => code))
  const blocks = new Map(child.blocks.map((block) => [block.code, block]))

  const saved = (updated: Child) => {
    queryClient.setQueryData<Child[]>(childrenKey(userId), (children) =>
      children?.map((each) => (each.id === updated.id ? updated : each)),
    )
    void queryClient.invalidateQueries({
      queryKey: ['privilege-journal', userId, child.id],
    })
  }
  const change = useMutation({
    mutationFn: (changes: PrivilegeChanges) =>
      client.changePrivileges(child.id, changes),
    onSuccess: saved,
    onError: (error, changes) => {
      if (errorCode(error) === 'REAUTH_REQUIRED') setWaiting(changes)
    },
  })
  const reconfirm = useMutation({
    mutationFn: async (changes: PrivilegeChanges) => {
      await client.reconfirm(password)
      return changes
    },
    onSuccess: (changes) => {
      setWaiting(null)
      setPassword('')
      change.mutate(changes)
    },
  })
  const lift = useMutation({
    mutationFn: (code: PrivilegeCode) =>
      client.liftPrivilegeBlock(child.id, code),
    onSuccess: saved,
  })
  const busy = change.isPending || reconfirm.isPending || lift.isPending

  const grant = (codes: readonly PrivilegeCode[]) =>
    change.mutate({
      grant: codes
        .filter((code) => !held.has(code))
        .map((code) => ({ code, mode: 'AUTONOMOUS' as const })),
    })
  const revoke = (codes: readonly PrivilegeCode[]) =>
    change.mutate({ revoke: codes.filter((code) => held.has(code)) })

  const blockNotice = (code: PrivilegeCode) => {
    const block = blocks.get(code)
    if (!block) return null
    return (
      <Stack
        direction="row"
        spacing={2}
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: 'wrap' }}
      >
        <Typography variant="body2" color="warning.main">
          {block.mine ? t('blockedByMe') : t('blockedBy', { name: block.by })}
        </Typography>
        {block.mine && (
          <Button
            size="small"
            disabled={busy}
            onClick={() => lift.mutate(code)}
          >
            {t('liftBlock')}
          </Button>
        )}
      </Stack>
    )
  }

  const featureRow = (feature: WorkshopFeature) => {
    const enabled = featureEnabled(feature, held)
    const missing = featureRequirements(feature).filter(
      (code) => !held.has(code),
    )
    const blockedByOther = feature.codes.some(
      (code) => blocks.has(code) && !blocks.get(code)!.mine,
    )
    const names = new Intl.ListFormat(i18n.resolvedLanguage).format([
      ...new Set(
        missing.map((code) => t(`feature_${featureOf(code)?.id ?? 'courses'}`)),
      ),
    ])
    return (
      <Box
        component="li"
        key={feature.id}
        sx={{ ...raisedSx, listStyle: 'none', p: 3 }}
      >
        <Stack spacing={1}>
          <FormControlLabel
            control={
              <Switch
                checked={enabled}
                disabled={
                  busy || (!enabled && (missing.length > 0 || blockedByOther))
                }
                onChange={(_event, checked) =>
                  checked
                    ? grant(feature.codes)
                    : revoke([...feature.codes, ...feature.extra])
                }
              />
            }
            label={t(`feature_${feature.id}`)}
          />
          <Typography variant="body2" color="text.secondary">
            {t(`featureHelp_${feature.id}`)}
          </Typography>
          {!enabled && missing.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              {t('requires', { features: names })}
            </Typography>
          )}
          {feature.codes.map((code) => (
            <Box key={code}>{blockNotice(code)}</Box>
          ))}
          {feature.extra.map((code) => (
            <Stack key={code} sx={{ pl: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={held.has(code)}
                    disabled={
                      busy ||
                      (!held.has(code) &&
                        (!enabled ||
                          (blocks.has(code) && !blocks.get(code)!.mine)))
                    }
                    onChange={(_event, checked) =>
                      checked ? grant([code]) : revoke([code])
                    }
                  />
                }
                label={t(`extra_${code}`)}
              />
              {blockNotice(code)}
            </Stack>
          ))}
        </Stack>
      </Box>
    )
  }

  const failure =
    change.error && errorCode(change.error) !== 'REAUTH_REQUIRED'
      ? change.error
      : lift.error
  return (
    <Stack spacing={3}>
      <Typography component="h3" variant="h6">
        {t('privilegesTitle')}
      </Typography>
      {failure && (
        <Alert severity="error">{t(`errors:${errorCode(failure)}`)}</Alert>
      )}
      <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
        {workshopFeatures.map(featureRow)}
      </Stack>
      <Typography component="h3" variant="h6">
        {t('assistantTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('assistantHelp')}
      </Typography>
      <Stack component="ul" spacing={1} sx={{ m: 0, p: 0 }}>
        {assistantTiers.map(({ tier }) => (
          <Box component="li" key={tier} sx={{ listStyle: 'none' }}>
            <FormControlLabel
              disabled
              control={<Switch checked={false} />}
              label={`${t('assistantTier', { tier })} · ${t(`tier_${tier}`)}`}
            />
          </Box>
        ))}
      </Stack>
      <Dialog
        open={waiting !== null}
        onClose={() => setWaiting(null)}
        fullWidth
        maxWidth="xs"
      >
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault()
            if (waiting) reconfirm.mutate(waiting)
          }}
        >
          <DialogTitle>{t('reconfirmTitle')}</DialogTitle>
          <DialogContent>
            <Stack spacing={3} sx={{ pt: 1 }}>
              <Typography>{t('reconfirmHelp')}</Typography>
              {reconfirm.isError && (
                <Alert severity="error">
                  {t(`errors:${errorCode(reconfirm.error)}`)}
                </Alert>
              )}
              <TextField
                id={`reconfirm-${child.id}`}
                type="password"
                label={t('newPassword')}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 256 } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setWaiting(null)}>{t('cancel')}</Button>
            <Button type="submit" variant="contained" disabled={busy}>
              {t('reconfirm')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Stack>
  )
}
