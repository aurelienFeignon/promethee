import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  assistantNotice,
  assistantNoticeVersion,
  assistantTiers,
  childrenKey,
  credentialsKey,
  errorCode,
  journalKey,
  gatedAssistantKeys,
  gatedAssistantTools,
} from '@promethee/api-client'
import type {
  AssistantGrantInput,
  Child,
  PrivilegeMode,
  GatedAssistantTool,
} from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useApiClient, useInfo } from '../../api'
import { NativeSelectField } from '../../components/NativeSelectField'
import { raisedSx } from '../../theme'
import { credentialsPath } from './AccountLinks'
import { BlockNotice } from './BlockNotice'
import { ChildConversations } from './ChildConversations'
import { ReconfirmDialog } from './ReconfirmDialog'

const modes = ['WITH_ADULT', 'AUTONOMOUS'] as const satisfies PrivilegeMode[]
/** Tiers a parent may open now; the others wait for their slices. */
const openTiers = [1, 2] as const

/**
 * The child's assistant on « Famille et droits » (ADR 0006, T5): opened by
 * a parent with one of its keys, a mode, a tier and its consent to the
 * notice; then summed up, edited or closed, and its conversations read.
 */
export function AssistantGrantPanel({
  child,
  userId,
}: {
  child: Child
  userId: string
}) {
  const { t } = useTranslation(['accounts', 'errors'])
  const queryClient = useQueryClient()
  const client = useApiClient()
  const [editing, setEditing] = useState(false)
  const assistant = child.assistant ?? null

  const saved = (updated: Child) => {
    queryClient.setQueryData<Child[]>(childrenKey(userId), (children) =>
      children?.map((each) => (each.id === updated.id ? updated : each)),
    )
    void queryClient.invalidateQueries({
      queryKey: journalKey(userId, child.id),
    })
  }
  const close = useMutation({
    mutationFn: () =>
      client.changePrivileges(child.id, { revoke: ['ai.chat'] }),
    onSuccess: (updated) => {
      setEditing(false)
      saved(updated)
    },
  })

  return (
    <Stack spacing={3}>
      <Typography component="h3" variant="h6">
        {t('assistantTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('assistantHelp')}
      </Typography>
      {close.isError && (
        <Alert severity="error">{t(`errors:${errorCode(close.error)}`)}</Alert>
      )}
      {assistant && !editing ? (
        <GrantSummary
          child={child}
          busy={close.isPending}
          onEdit={() => setEditing(true)}
          onClose={() => close.mutate()}
        />
      ) : (
        <GrantForm
          child={child}
          userId={userId}
          onSaved={(updated) => {
            setEditing(false)
            saved(updated)
          }}
          onCancel={assistant ? () => setEditing(false) : undefined}
        />
      )}
      <ChildConversations child={child} userId={userId} />
    </Stack>
  )
}

/** The texts of each tool of tier 5, in `accounts`. */
const gatedToolTexts = {
  stl: {
    label: 'grantStl',
    help: 'grantStlHelp',
    missing: 'grantStlNoUpload',
    summary: 'grantSummaryStl',
  },
  print: {
    label: 'grantPrint',
    help: 'grantPrintHelp',
    missing: 'grantPrintNoLibrary',
    summary: 'grantSummaryPrint',
  },
  circuit: {
    label: 'grantCircuit',
    help: 'grantCircuitHelp',
    missing: 'grantCircuitNoInventory',
    summary: 'grantSummaryCircuit',
  },
} as const satisfies Record<GatedAssistantTool, Record<string, string>>

/** A tool of tier 5, closed without its workshop code (`held`). */
function GatedToolOption({
  tool,
  checked,
  disabled,
  held,
  onChange,
}: {
  tool: GatedAssistantTool
  checked: boolean
  disabled: boolean
  held: boolean
  onChange: (checked: boolean) => void
}) {
  const { t } = useTranslation('accounts')
  const texts = gatedToolTexts[tool]
  return (
    <Stack spacing={1}>
      <FormControlLabel
        control={
          <Checkbox
            checked={checked}
            disabled={disabled}
            onChange={(_event, on) => onChange(on)}
          />
        }
        label={t(texts.label)}
      />
      <Typography variant="body2" color="text.secondary">
        {t(held ? texts.help : texts.missing)}
      </Typography>
    </Stack>
  )
}

/** What the assistant of the child is now, and both agreements. */
function GrantSummary({
  child,
  busy,
  onEdit,
  onClose,
}: {
  child: Child
  busy: boolean
  onEdit: () => void
  onClose: () => void
}) {
  const { t } = useTranslation('accounts')
  const assistant = child.assistant!
  const name = child.displayName
  return (
    <Box sx={{ ...raisedSx, p: 3 }}>
      <Stack spacing={1}>
        <Typography role="status">{t('grantSummary', { name })}</Typography>
        <Typography color="text.secondary">
          {t('grantSummaryMode', { mode: t(`mode_${assistant.mode}`) })}
        </Typography>
        <Typography color="text.secondary">
          {t('grantSummaryTier', {
            tier: assistant.tier,
            label: t(`tier_${assistant.tier}`),
          })}
        </Typography>
        {assistant.plan && (
          <Typography color="text.secondary">
            {t(
              assistant.plan.selfApply
                ? 'grantSummaryPlanSelf'
                : 'grantSummaryPlan',
            )}
          </Typography>
        )}
        {gatedAssistantKeys.map(
          (key) =>
            assistant[key] && (
              <Typography key={key} color="text.secondary">
                {t(gatedToolTexts[key].summary)}
              </Typography>
            ),
        )}
        <Typography color="text.secondary">
          {assistant.credentialId === null
            ? t('grantKeyGone')
            : assistant.mine
              ? t('grantKeyMine')
              : t('grantKeyOther', { name: assistant.grantedBy })}
        </Typography>
        {assistant.consentAt && (
          <Typography color="text.secondary">
            {t('grantConsentAt', { at: new Date(assistant.consentAt) })}
          </Typography>
        )}
        <Typography color="text.secondary">
          {assistant.childAssentAt
            ? t('grantChildAt', { name, at: new Date(assistant.childAssentAt) })
            : t('grantChildPending', { name })}
        </Typography>
        {!assistant.noticeCurrent && (
          <Alert severity="warning">{t('grantOutdated')}</Alert>
        )}
        <Stack direction="row" spacing={2} sx={{ pt: 2 }}>
          <Button variant="outlined" disabled={busy} onClick={onEdit}>
            {t('grantEdit')}
          </Button>
          <Button color="error" disabled={busy} onClick={onClose}>
            {t('grantClose')}
          </Button>
        </Stack>
      </Stack>
    </Box>
  )
}

/** Opens the assistant, or changes how it is open. */
function GrantForm({
  child,
  userId,
  onSaved,
  onCancel,
}: {
  child: Child
  userId: string
  onSaved: (child: Child) => void
  onCancel?: () => void
}) {
  const { t, i18n } = useTranslation(['accounts', 'errors'])
  const client = useApiClient()
  const info = useInfo()
  const available = info.data?.aiAvailable === true
  const credentials = useQuery({
    queryKey: credentialsKey(userId),
    queryFn: ({ signal }) => client.listCredentials(signal),
    enabled: available,
  })
  const assistant = child.assistant ?? null
  // Another parent's key is not in the list: the first own key is shown.
  const [credentialId, setCredentialId] = useState(
    assistant?.credentialId ?? '',
  )
  // Before 9, counted as the API does, or without a birth month, the
  // assistant opens with an adult only (ADR 0006, T5, A3).
  const young = !child.autonomyAllowed
  const [mode, setMode] = useState<PrivilegeMode>(
    young ? 'WITH_ADULT' : (assistant?.mode ?? 'WITH_ADULT'),
  )
  const [tier, setTier] = useState<1 | 2>(assistant?.tier ?? 1)
  // The plans of tier 4 (T6), over tier 2 only; « Je fais seul » from 9.
  const [plan, setPlan] = useState(Boolean(assistant?.plan))
  const [selfApply, setSelfApply] = useState(
    !young && (assistant?.plan?.selfApply ?? false),
  )
  const planOpen = tier === 2 && plan
  // The tools of tier 5 (T7 to T9), over tier 2 only, each for a child who
  // holds its workshop code.
  const [gated, setGated] = useState(
    () =>
      Object.fromEntries(
        gatedAssistantKeys.map((key) => [key, Boolean(assistant?.[key])]),
      ) as Record<GatedAssistantTool, boolean>,
  )
  const holds = (key: GatedAssistantTool) =>
    child.privileges.some(({ code }) => code === gatedAssistantTools[key].needs)
  const gatedOpen = (key: GatedAssistantTool) =>
    tier === 2 && holds(key) && gated[key]
  const [consent, setConsent] = useState(false)
  const [waiting, setWaiting] = useState<AssistantGrantInput | null>(null)
  const grant = useMutation({
    mutationFn: (payload: AssistantGrantInput) =>
      client.grantAssistant(child.id, payload),
    onSuccess: onSaved,
    onError: (error, payload) => {
      if (errorCode(error) === 'REAUTH_REQUIRED') setWaiting(payload)
    },
  })
  const block = child.blocks.find(({ code }) => code === 'ai.chat')
  const lift = useMutation({
    mutationFn: () => client.liftPrivilegeBlock(child.id, 'ai.chat'),
    onSuccess: onSaved,
  })

  if (!info.isSuccess || (available && !credentials.isSuccess)) return null
  if (!available)
    return (
      <Typography color="text.secondary">{t('grantUnavailable')}</Typography>
    )
  if (child.age === null)
    return (
      <Alert severity="info">
        {t('grantBirthRequired', { name: child.displayName })}
      </Alert>
    )
  const keys = credentials.data!
  if (!keys.length)
    return (
      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Typography color="text.secondary">{t('grantNoKey')}</Typography>
        <Button component={Link} to={credentialsPath} variant="outlined">
          {t('grantAddKey')}
        </Button>
      </Stack>
    )
  // Revoked by me, I may reopen it; by the other parent, I may not.
  const blockNotice = block && (
    <BlockNotice
      block={block}
      busy={lift.isPending}
      onLift={() => lift.mutate()}
    />
  )
  if (block && !block.mine) return blockNotice

  const keyValue = keys.some(({ id }) => id === credentialId)
    ? credentialId
    : keys[0]!.id
  const notice = assistantNotice.parent[resolveLocale(i18n.resolvedLanguage)]
  const failure =
    grant.error && errorCode(grant.error) !== 'REAUTH_REQUIRED'
      ? grant.error
      : lift.error
  const prefix = `assistant-${child.id}`
  return (
    <>
      <Stack
        component="form"
        spacing={3}
        aria-label={t('grantOpen')}
        onSubmit={(event) => {
          event.preventDefault()
          grant.mutate({
            credentialId: keyValue,
            mode,
            tier,
            plan: planOpen ? { selfApply: selfApply && !young } : null,
            ...Object.fromEntries(
              gatedAssistantKeys.map((key) => [key, gatedOpen(key)]),
            ),
            noticeVersion: assistantNoticeVersion,
            consent: true,
          })
        }}
      >
        {blockNotice}
        {failure && (
          <Alert severity="error">{t(`errors:${errorCode(failure)}`)}</Alert>
        )}
        <NativeSelectField
          id={`${prefix}-key`}
          label={t('grantKey')}
          value={keyValue}
          onChange={(event) => setCredentialId(event.target.value)}
        >
          {keys.map((key) => (
            <option key={key.id} value={key.id}>
              {key.label}
            </option>
          ))}
        </NativeSelectField>
        <FormControl>
          <FormLabel id={`${prefix}-mode`}>{t('grantMode')}</FormLabel>
          <RadioGroup
            aria-labelledby={`${prefix}-mode`}
            value={mode}
            onChange={(event) => setMode(event.target.value as PrivilegeMode)}
          >
            {modes.map((each) => (
              <FormControlLabel
                key={each}
                value={each}
                disabled={young && each === 'AUTONOMOUS'}
                control={<Radio />}
                label={t(`mode_${each}`)}
              />
            ))}
          </RadioGroup>
          {young && (
            <Typography variant="body2" color="text.secondary">
              {t('grantAutonomyAge')}
            </Typography>
          )}
          <Typography
            variant="body2"
            color={mode === 'AUTONOMOUS' ? 'warning.main' : 'text.secondary'}
          >
            {t(`modeHelp_${mode}`)}
          </Typography>
        </FormControl>
        <FormControl>
          <FormLabel id={`${prefix}-tier`}>{t('grantTier')}</FormLabel>
          <RadioGroup
            aria-labelledby={`${prefix}-tier`}
            value={String(tier)}
            onChange={(event) => setTier(Number(event.target.value) as 1 | 2)}
          >
            {assistantTiers.map(({ tier: each }) => {
              const open = (openTiers as readonly number[]).includes(each)
              const label = `${t('assistantTier', { tier: each })} · ${t(`tier_${each}`)}`
              return (
                <FormControlLabel
                  key={each}
                  value={String(each)}
                  disabled={!open}
                  control={<Radio />}
                  label={open ? label : `${label} (${t('tierSoon')})`}
                />
              )
            })}
          </RadioGroup>
        </FormControl>
        <Stack spacing={1}>
          <FormControlLabel
            control={
              <Checkbox
                checked={planOpen}
                disabled={tier !== 2}
                onChange={(_event, checked) => setPlan(checked)}
              />
            }
            label={t('grantPlan')}
          />
          <Typography variant="body2" color="text.secondary">
            {t('grantPlanHelp')}
          </Typography>
          {planOpen && (
            <Box sx={{ pl: 4 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={selfApply && !young}
                    disabled={young}
                    onChange={(_event, checked) => setSelfApply(checked)}
                  />
                }
                label={t('grantPlanSelfApply')}
              />
              {young && (
                <Typography variant="body2" color="text.secondary">
                  {t('grantPlanSelfApplyAge')}
                </Typography>
              )}
            </Box>
          )}
        </Stack>
        {gatedAssistantKeys.map((key) => (
          <GatedToolOption
            key={key}
            tool={key}
            checked={gatedOpen(key)}
            disabled={tier !== 2 || !holds(key)}
            held={holds(key)}
            onChange={(checked) =>
              setGated((current) => ({ ...current, [key]: checked }))
            }
          />
        ))}
        <Box sx={{ ...raisedSx, p: 3 }}>
          <Stack spacing={2}>
            <Typography component="h4" variant="subtitle1">
              {t('grantNoticeTitle')}
            </Typography>
            {notice.map((paragraph) => (
              <Typography key={paragraph} variant="body2">
                {paragraph}
              </Typography>
            ))}
          </Stack>
        </Box>
        <FormControlLabel
          control={
            <Checkbox
              checked={consent}
              required
              onChange={(_event, checked) => setConsent(checked)}
            />
          }
          label={t('grantConsent')}
        />
        <Stack direction="row" spacing={2}>
          <Button
            type="submit"
            variant="contained"
            disabled={!consent || grant.isPending}
          >
            {t(assistant ? 'grantSave' : 'grantOpen')}
          </Button>
          {onCancel && <Button onClick={onCancel}>{t('cancel')}</Button>}
        </Stack>
      </Stack>
      <ReconfirmDialog
        open={waiting !== null}
        help={t('grantReconfirm')}
        onCancel={() => setWaiting(null)}
        onConfirmed={() => {
          setWaiting(null)
          grant.mutate(waiting!)
        }}
      />
    </>
  )
}
