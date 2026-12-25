import { useRef, useState } from 'react'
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
  childrenKey,
  errorCode,
  featureChanges,
  featureState,
  journalKey,
  workshopFeatures,
} from '@promethee/api-client'
import type {
  Child,
  PrivilegeChanges,
  PrivilegeCode,
  WorkshopFeature,
} from '@promethee/api-client'
import { useApiClient } from '../../api'
import { raisedSx } from '../../theme'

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
  const client = useApiClient()
  const [waiting, setWaiting] = useState<PrivilegeChanges | null>(null)
  const [password, setPassword] = useState('')
  const held = new Set<string>(child.privileges.map(({ code }) => code))
  const blocks = new Map(child.blocks.map((block) => [block.code, block]))

  const saved = (updated: Child) => {
    queryClient.setQueryData<Child[]>(childrenKey(userId), (children) =>
      children?.map((each) => (each.id === updated.id ? updated : each)),
    )
    void queryClient.invalidateQueries({
      queryKey: journalKey(userId, child.id),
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
  // The changes the password unlocks; a cancel drops them, so a late
  // answer to a cancelled reconfirmation saves nothing.
  const pending = useRef<PrivilegeChanges | null>(null)
  const reconfirm = useMutation({
    mutationFn: async (changes: PrivilegeChanges) => {
      await client.reconfirm(password)
      return changes
    },
    onSuccess: (changes) => {
      if (pending.current !== changes) return
      pending.current = null
      setWaiting(null)
      setPassword('')
      change.mutate(changes)
    },
  })
  const cancel = () => {
    pending.current = null
    reconfirm.reset()
    setWaiting(null)
    setPassword('')
  }
  const lift = useMutation({
    mutationFn: (code: PrivilegeCode) =>
      client.liftPrivilegeBlock(child.id, code),
    onSuccess: saved,
  })
  const busy = change.isPending || reconfirm.isPending || lift.isPending

  const toggle = (codes: readonly PrivilegeCode[], on: boolean) =>
    change.mutate(featureChanges(codes, on, held))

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
    const { enabled, missingFeatures, canEnable, extras } = featureState(
      feature,
      held,
      blocks,
    )
    const names = new Intl.ListFormat(i18n.resolvedLanguage).format(
      missingFeatures.map((id) => t(`feature_${id}`)),
    )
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
                disabled={busy || (!enabled && !canEnable)}
                onChange={(_event, checked) =>
                  toggle(
                    checked
                      ? feature.codes
                      : [...feature.codes, ...feature.extra],
                    checked,
                  )
                }
              />
            }
            label={t(`feature_${feature.id}`)}
          />
          <Typography variant="body2" color="text.secondary">
            {t(`featureHelp_${feature.id}`)}
          </Typography>
          {!enabled && missingFeatures.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              {t('requires', { features: names })}
            </Typography>
          )}
          {feature.codes.map((code) => (
            <Box key={code}>{blockNotice(code)}</Box>
          ))}
          {extras.map((extra) => (
            <Stack key={extra.code} sx={{ pl: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={extra.held}
                    disabled={busy || (!extra.held && !extra.canEnable)}
                    onChange={(_event, checked) =>
                      toggle([extra.code], checked)
                    }
                  />
                }
                label={t(`extra_${extra.code}`)}
              />
              {blockNotice(extra.code)}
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
      <Dialog open={waiting !== null} onClose={cancel} fullWidth maxWidth="xs">
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault()
            if (!waiting) return
            pending.current = waiting
            reconfirm.mutate(waiting)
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
            <Button onClick={cancel}>{t('cancel')}</Button>
            <Button type="submit" variant="contained" disabled={busy}>
              {t('reconfirm')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Stack>
  )
}
