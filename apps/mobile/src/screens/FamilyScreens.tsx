import { useRef, useState } from 'react'
import { View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  accountPaths,
  assistantTiers,
  childrenKey,
  errorCode,
  featureChanges,
  featureState,
  journalKey,
  maxPasswordLength,
  workshopFeatures,
} from '@promethee/api-client'
import type {
  Child,
  Journal,
  PrivilegeChanges,
  PrivilegeCode,
} from '@promethee/api-client'
import {
  Body,
  Button,
  Chip,
  Field,
  Message,
  PageControls,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  Title,
} from '../components/ui'
import { openPage } from '../links'
import { useExclusive } from '../exclusive'
import { joinNames } from '../format'
import type { Learner } from '../learning/queries'
import { radius, space, usePalette } from '../theme'

/** Journal of a child, page by page, alike for the child and its parents. */
function JournalPanel({
  queryKey,
  load,
}: {
  queryKey: readonly unknown[]
  load: (page: number, signal: AbortSignal) => Promise<Journal>
}) {
  const { t } = useTranslation('accounts')
  const [page, setPage] = useState(1)
  const journal = useQuery({
    queryKey: [...queryKey, page],
    queryFn: ({ signal }) => load(page, signal),
  })
  return (
    <View style={{ gap: space(2) }}>
      <SectionTitle>{t('journalTitle')}</SectionTitle>
      <QueryState query={journal} loadingText={t('journalLoading')} />
      {journal.data?.entries.length === 0 && (
        <Body muted>{t('journalEmpty')}</Body>
      )}
      {journal.data?.entries.map((entry) => (
        <View key={entry.id}>
          <Body>
            {t(`event_${entry.type}`, {
              code: t(`code_${entry.code}`),
              actor: entry.actor ?? t('system'),
            })}
          </Body>
          <Body muted>{new Date(entry.at).toLocaleString()}</Body>
        </View>
      ))}
      {journal.data && (
        <PageControls
          page={page}
          hasMore={journal.data.hasMore}
          onPageChange={setPage}
        />
      )}
    </View>
  )
}

/**
 * A parent's family, as « Famille et droits » on the site: claim a child,
 * then its features, second parent, devices and journal. The birth month
 * is corrected on the site.
 */
export function FamilyScreen({
  learner,
  server,
}: {
  learner: Learner
  server: string
}) {
  const { t } = useTranslation('accounts')
  const { client, userId } = learner
  const queryClient = useQueryClient()
  const children = useQuery({
    queryKey: childrenKey(userId),
    queryFn: ({ signal }) => client.listChildren(signal),
  })
  const [code, setCode] = useState('')
  const claim = useExclusive(
    useMutation({
      mutationFn: () => client.claimInvitation(code),
      onSuccess: () => {
        setCode('')
        return queryClient.invalidateQueries({
          queryKey: childrenKey(userId),
        })
      },
    }),
  )
  return (
    <>
      <Panel>
        <Body muted>{t('familyHelp')}</Body>
        <SectionTitle>{t('claimTitle')}</SectionTitle>
        <Body muted>{t('claimHelp')}</Body>
        {claim.isError && <RequestError error={claim.error} />}
        {claim.isSuccess && (
          <Message tone="success">
            {t('claimed', { name: claim.data.displayName })}
          </Message>
        )}
        <Field
          label={t('invitationCode')}
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={16}
        />
        <Button
          label={t(claim.busy ? 'claiming' : 'claim')}
          disabled={claim.busy || !code.trim()}
          onPress={() => claim.run()}
        />
      </Panel>
      <QueryState query={children} loadingText={t('childrenLoading')} />
      {children.data?.length === 0 && (
        <Panel>
          <Body muted>{t('childrenEmpty')}</Body>
        </Panel>
      )}
      {children.data?.map((child) => (
        <ChildPanel
          key={child.id}
          child={child}
          learner={learner}
          server={server}
        />
      ))}
    </>
  )
}

function ChildPanel({
  child,
  learner,
  server,
}: {
  child: Child
  learner: Learner
  server: string
}) {
  const { t, i18n } = useTranslation('accounts')
  const { client, userId } = learner
  return (
    <Panel>
      <Title>{child.displayName}</Title>
      <Body muted>
        {child.username} ·{' '}
        {child.age === null
          ? t('childAgeUnknown')
          : t('childAge', { age: child.age })}
      </Body>
      <Body muted>
        {t('guardians', {
          names: joinNames(
            i18n.resolvedLanguage,
            child.guardians.map(({ displayName }) => displayName),
          ),
        })}
      </Body>
      <PrivilegesSection child={child} learner={learner} server={server} />
      {child.guardians.length < 2 && (
        <SecondGuardian child={child} learner={learner} />
      )}
      <ChildDevices child={child} learner={learner} />
      <JournalPanel
        queryKey={journalKey(userId, child.id)}
        load={(page, signal) => client.getChildJournal(child.id, page, signal)}
      />
    </Panel>
  )
}

/**
 * One checkbox per feature and per extra. Opening asks the password,
 * valid 10 minutes; closing never does. The assistant opens on the site.
 */
function PrivilegesSection({
  child,
  learner,
  server,
}: {
  child: Child
  learner: Learner
  server: string
}) {
  const { t, i18n } = useTranslation('accounts')
  const palette = usePalette()
  const { client, userId } = learner
  const queryClient = useQueryClient()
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
  const change = useExclusive(
    useMutation({
      mutationFn: (changes: PrivilegeChanges) =>
        client.changePrivileges(child.id, changes),
      onSuccess: saved,
      onError: (error, changes) => {
        if (errorCode(error) === 'REAUTH_REQUIRED') setWaiting(changes)
      },
    }),
  )
  // The changes the password unlocks; a cancel drops them, so a late
  // answer to a cancelled reconfirmation saves nothing.
  const pending = useRef<PrivilegeChanges | null>(null)
  const reconfirm = useExclusive(
    useMutation({
      mutationFn: async (changes: PrivilegeChanges) => {
        await client.reconfirm(password)
        return changes
      },
    }),
  )
  const confirm = (changes: PrivilegeChanges) => {
    pending.current = changes
    reconfirm.run(changes, {
      onSuccess: () => {
        if (pending.current !== changes) return
        pending.current = null
        setWaiting(null)
        setPassword('')
        change.run(changes)
      },
    })
  }
  const cancel = () => {
    pending.current = null
    reconfirm.reset()
    setWaiting(null)
    setPassword('')
  }
  const lift = useExclusive(
    useMutation({
      mutationFn: (code: PrivilegeCode) =>
        client.liftPrivilegeBlock(child.id, code),
      onSuccess: saved,
    }),
  )
  const writing = change.busy || reconfirm.busy || lift.busy
  // The switches wait for the password asked, or its cancel.
  const busy = writing || waiting !== null
  const toggle = (codes: readonly PrivilegeCode[], on: boolean) =>
    change.run(featureChanges(codes, on, held))
  const notice = (code: PrivilegeCode) => {
    const block = blocks.get(code)
    if (!block) return null
    return (
      <View key={`block-${code}`} style={{ gap: space(1) }}>
        <Message tone="warning">
          {block.mine ? t('blockedByMe') : t('blockedBy', { name: block.by })}
        </Message>
        {block.mine && (
          <Button
            variant="text"
            label={t('liftBlock')}
            disabled={busy}
            onPress={() => lift.run(code)}
          />
        )}
      </View>
    )
  }
  const failure =
    change.isError && errorCode(change.error) !== 'REAUTH_REQUIRED'
      ? change.error
      : lift.error
  return (
    <View style={{ gap: space(3) }}>
      <SectionTitle>{t('privilegesTitle')}</SectionTitle>
      {failure ? <RequestError error={failure} /> : null}
      {waiting && (
        <View
          style={{
            gap: space(2),
            padding: space(3),
            borderRadius: radius.inset,
            backgroundColor: palette.raised,
          }}
        >
          <Body>{t('reconfirmHelp')}</Body>
          {reconfirm.isError && <RequestError error={reconfirm.error} />}
          <Field
            label={t('newPassword')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            maxLength={maxPasswordLength}
          />
          <Button
            label={t('reconfirm')}
            disabled={writing || !password}
            onPress={() => confirm(waiting)}
          />
          <Button variant="text" label={t('cancel')} onPress={cancel} />
        </View>
      )}
      {workshopFeatures.map((feature) => {
        const { enabled, missingFeatures, canEnable, extras } = featureState(
          feature,
          held,
          blocks,
        )
        return (
          <View key={feature.id} style={{ gap: space(2) }}>
            <Chip
              role="checkbox"
              label={t(`feature_${feature.id}`)}
              checked={enabled}
              disabled={busy || (!enabled && !canEnable)}
              onPress={() =>
                toggle(
                  enabled
                    ? [...feature.codes, ...feature.extra]
                    : feature.codes,
                  !enabled,
                )
              }
            />
            <Body muted>{t(`featureHelp_${feature.id}`)}</Body>
            {!enabled && missingFeatures.length > 0 && (
              <Body muted>
                {t('requires', {
                  features: joinNames(
                    i18n.resolvedLanguage,
                    missingFeatures.map((id) => t(`feature_${id}`)),
                  ),
                })}
              </Body>
            )}
            {feature.codes.map(notice)}
            {extras.map((extra) => (
              <View
                key={extra.code}
                style={{ gap: space(1), paddingLeft: space(4) }}
              >
                <Chip
                  role="checkbox"
                  label={t(`extra_${extra.code}`)}
                  checked={extra.held}
                  disabled={busy || (!extra.held && !extra.canEnable)}
                  onPress={() => toggle([extra.code], !extra.held)}
                />
                {notice(extra.code)}
              </View>
            ))}
          </View>
        )
      })}
      <ChildAssistantState child={child} server={server} />
    </View>
  )
}

/**
 * The assistant of a child as the site sums it up, read only: the tiers
 * open up to the one granted, the mode and the agreements. It is opened,
 * set and closed on the site, which asks the parent's agreement to the
 * notice, and its conversations are read there (ADR 0006, T5).
 */
function ChildAssistantState({
  child,
  server,
}: {
  child: Child
  server: string
}) {
  const { t } = useTranslation(['accounts', 'mobile'])
  const { assistant, displayName: name } = child
  return (
    <>
      <SectionTitle>{t('assistantTitle')}</SectionTitle>
      {assistant ? (
        <>
          <Body>{t('grantSummary', { name })}</Body>
          <Body muted>
            {t('grantSummaryMode', { mode: t(`mode_${assistant.mode}`) })}
          </Body>
        </>
      ) : (
        <Body muted>{t('assistantHelp')}</Body>
      )}
      {assistantTiers.map(({ tier }) => (
        <Chip
          key={tier}
          role="checkbox"
          label={`${t('assistantTier', { tier })} · ${t(`tier_${tier}`)}`}
          checked={Boolean(assistant && tier <= assistant.tier)}
          disabled
          onPress={() => undefined}
        />
      ))}
      {assistant && (
        <>
          {assistant.consentAt && (
            <Body muted>
              {t('grantConsentAt', { at: new Date(assistant.consentAt) })}
            </Body>
          )}
          <Body muted>
            {assistant.childAssentAt
              ? t('grantChildAt', {
                  name,
                  at: new Date(assistant.childAssentAt),
                })
              : t('grantChildPending', { name })}
          </Body>
          {!assistant.noticeCurrent && (
            <Message tone="warning" live={false}>
              {t('grantOutdated')}
            </Message>
          )}
        </>
      )}
      <Body muted>{t('mobile:assistantFamilyOnSite')}</Body>
      <Button
        variant="outlined"
        label={t('mobile:assistantFamilyOpen')}
        hint={t('mobile:keysOnSiteHint')}
        onPress={() => openPage(`${server}${accountPaths.family}`)}
      />
    </>
  )
}

function SecondGuardian({
  child,
  learner,
}: {
  child: Child
  learner: Learner
}) {
  const { t } = useTranslation('accounts')
  const invite = useExclusive(
    useMutation({ mutationFn: () => learner.client.inviteGuardian(child.id) }),
  )
  return (
    <View style={{ gap: space(2) }}>
      <SectionTitle>{t('secondGuardianTitle')}</SectionTitle>
      <Body muted>{t('secondGuardianHelp')}</Body>
      {invite.data && (
        <Message tone="success">
          {`${t('code', { code: invite.data.code })} · ${t('codeExpires', {
            at: new Date(invite.data.expiresAt),
          })}`}
        </Message>
      )}
      {invite.isError && <RequestError error={invite.error} />}
      <Button
        variant="outlined"
        label={t('inviteGuardian')}
        disabled={invite.busy}
        onPress={() => invite.run()}
      />
    </View>
  )
}

function ChildDevices({ child, learner }: { child: Child; learner: Learner }) {
  const { t } = useTranslation(['accounts', 'auth'])
  const queryClient = useQueryClient()
  const queryKey = ['child-devices', child.id]
  const devices = useQuery({
    queryKey,
    queryFn: ({ signal }) => learner.client.listChildDevices(child.id, signal),
  })
  const revoke = useExclusive(
    useMutation({
      mutationFn: (id: string) =>
        learner.client.revokeChildDevice(child.id, id),
      onSettled: () => queryClient.invalidateQueries({ queryKey }),
    }),
  )
  return (
    <View style={{ gap: space(2) }}>
      <SectionTitle>{t('childDevicesTitle')}</SectionTitle>
      <Body muted>{t('childDevicesHelp')}</Body>
      <QueryState query={devices} loadingText={t('auth:devicesLoading')} />
      {devices.data?.length === 0 && (
        <Body muted>{t('auth:devicesEmpty')}</Body>
      )}
      {devices.data?.map((device) => (
        <Button
          key={device.id}
          variant="outlined"
          label={`${t('auth:revoke')} · ${device.name}`}
          accessibilityLabel={t('auth:revokeDevice', { name: device.name })}
          disabled={revoke.busy}
          onPress={() => revoke.run(device.id)}
        />
      ))}
      {revoke.isError && <RequestError error={revoke.error} />}
    </View>
  )
}

/** The operator approves or refuses the adults who signed up on the site. */
export function ApprovalsScreen({ learner }: { learner: Learner }) {
  const { t } = useTranslation('accounts')
  const { client, userId } = learner
  const queryClient = useQueryClient()
  const queryKey = ['pending-adults', userId]
  const pending = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.listPendingAdults(signal),
  })
  const decide = useExclusive(
    useMutation({
      mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
        approve ? client.approveAdult(id) : client.refuseAdult(id),
      onSettled: () => queryClient.invalidateQueries({ queryKey }),
    }),
  )
  return (
    <Panel>
      <Body muted>{t('approvalsHelp')}</Body>
      <QueryState query={pending} loadingText={t('approvalsLoading')} />
      {decide.isError && <RequestError error={decide.error} />}
      {pending.data?.length === 0 && <Body muted>{t('approvalsEmpty')}</Body>}
      {pending.data?.map((adult) => (
        <View key={adult.id} style={{ gap: space(2) }}>
          <Title size="small">{adult.displayName}</Title>
          <Body>{adult.email}</Body>
          <Body muted>
            {t('signedUpAt', { at: new Date(adult.createdAt) })}
          </Body>
          <Button
            label={t('approve')}
            accessibilityLabel={t('approveAccount', {
              name: adult.displayName,
            })}
            disabled={decide.busy}
            onPress={() => decide.run({ id: adult.id, approve: true })}
          />
          <Button
            variant="text"
            label={t('refuse')}
            accessibilityLabel={t('refuseAccount', { name: adult.displayName })}
            disabled={decide.busy}
            onPress={() => decide.run({ id: adult.id, approve: false })}
          />
        </View>
      ))}
    </Panel>
  )
}

/** « Ce que voient tes parents », as on the site. */
export function OversightScreen({ learner }: { learner: Learner }) {
  const { t, i18n } = useTranslation('accounts')
  const { client, userId } = learner
  const oversight = useQuery({
    queryKey: ['oversight', userId],
    queryFn: ({ signal }) => client.getOversight(signal),
  })
  return (
    <>
      <Panel>
        <Body muted>{t('transparencyHelp')}</Body>
        <QueryState query={oversight} loadingText={t('journalLoading')} />
        {oversight.data && (
          <>
            <Body>
              {t('transparencyParents', {
                names: joinNames(
                  i18n.resolvedLanguage,
                  oversight.data.guardians.map(
                    ({ displayName }) => displayName,
                  ),
                ),
              })}
            </Body>
            <SectionTitle>{t('transparencyOpen')}</SectionTitle>
            {oversight.data.privileges.length === 0 ? (
              <Body muted>{t('transparencyNone')}</Body>
            ) : (
              oversight.data.privileges.map(({ code }) => (
                <Body key={code}>{`• ${t(`code_${code}`)}`}</Body>
              ))
            )}
          </>
        )}
      </Panel>
      <Panel>
        <JournalPanel
          queryKey={journalKey(userId, userId)}
          load={(page, signal) => client.getMyJournal(page, signal)}
        />
      </Panel>
    </>
  )
}
