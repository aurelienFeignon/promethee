import { useState } from 'react'
import { Image, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accountPages } from '@promethee/api-client'
import type { AccountPage, Profile } from '@promethee/api-client'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  LinkRow,
  Message,
  MetaLabel,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  Title,
  Text,
} from '../components/ui'
import {
  useDevices,
  useProfilePhoto,
  useRevokeDevice,
} from '../account/queries'
import { KeysPanel } from '../assistant/KeysPanel'
import { useExclusive } from '../exclusive'
import type { Learner } from '../learning/queries'
import { isActiveAdult } from '../privileges'
import type { Navigate, Route } from '../navigation'
import { themeModes } from '../storage'
import { radius, space, useThemeChoice, usePalette } from '../theme'

/** Screens of the account pages of the site (`accountPages`). */
const accountRoutes: Record<AccountPage, Route> = {
  family: { name: 'family' },
  approvals: { name: 'approvals' },
  transparency: { name: 'oversight' },
}

/**
 * « Mon compte », as the account dialog of the site: the profile and its
 * photo, the theme, the connected devices, an adult's provider keys, read
 * only, and the sign-out. The photo and the keys are changed on the site;
 * the language, in the header of the page.
 */
export function AccountScreen({
  learner,
  profile,
  server,
  onSignOut,
  navigate,
}: {
  learner: Learner
  profile: Profile
  server: string
  onSignOut: () => Promise<void>
  navigate: Navigate
}) {
  const { t } = useTranslation(['auth', 'mobile', 'accounts'])
  const signOut = useExclusive(useMutation({ mutationFn: onSignOut }))
  const adult = profile.role === 'PARENT'
  const links = accountPages(profile).map(
    (page) => [page, accountRoutes[page]] as const,
  )
  return (
    <>
      <ProfileCard learner={learner} profile={profile} />
      <PreferencesPanel />
      <Panel>
        {links.map(([page, route]) => (
          <LinkRow
            key={page}
            title={t(`accounts:${page}Link`)}
            detail={t(`accounts:${page}Help`)}
            onPress={() => navigate(route)}
          />
        ))}
      </Panel>
      {/* A child's devices are managed by its parents, and it has no key. */}
      {adult && <DevicesPanel learner={learner} />}
      {isActiveAdult(profile) && (
        <KeysPanel learner={learner} server={server} />
      )}
      <Panel>
        <Body muted>{t('mobile:signOutHelp')}</Body>
        {signOut.isError && <RequestError error={signOut.error} />}
        <Button
          variant="outlined"
          label={t(signOut.busy ? 'signingOut' : 'signOut')}
          disabled={signOut.busy}
          onPress={() => signOut.run()}
        />
      </Panel>
    </>
  )
}

/** Photo, or initial, name and role of the account. */
function ProfileCard({
  learner,
  profile,
}: {
  learner: Learner
  profile: Profile
}) {
  const { t } = useTranslation(['auth', 'mobile'])
  const palette = usePalette()
  const photo = useProfilePhoto(
    learner,
    profile.privileges.includes('profile.photo'),
  )
  const image = photo.data?.image
  const size = 64
  return (
    <Panel>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}
      >
        {image ? (
          <Image
            testID="profile-photo"
            // Decorative: the name follows.
            accessible={false}
            source={{ uri: `data:image/jpeg;base64,${image}` }}
            style={{ width: size, height: size, borderRadius: radius.pill }}
          />
        ) : (
          <View
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={{
              width: size,
              height: size,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette.primary,
            }}
          >
            <Title size="page" tone="onPrimary">
              {profile.displayName.slice(0, 1).toUpperCase()}
            </Title>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Title>{profile.displayName}</Title>
          <Body muted>{t(profile.role)}</Body>
        </View>
      </View>
      <Body muted>{t('mobile:photoOnSite')}</Body>
    </Panel>
  )
}

/**
 * Theme, as the preferences of the site. The language is chosen in the
 * header of every page, this one included.
 */
function PreferencesPanel() {
  const { t } = useTranslation('navigation')
  const theme = useThemeChoice()
  return (
    <Panel>
      <ChipGroup label={t('theme')}>
        {themeModes.map((mode) => (
          <Chip
            key={mode}
            label={t(mode)}
            checked={mode === theme.mode}
            onPress={() => theme.choose(mode)}
          />
        ))}
      </ChipGroup>
    </Panel>
  )
}

/**
 * « Appareils connectés »: the devices holding a key of the account. This
 * device is revoked by signing out, which also forgets its key.
 */
function DevicesPanel({ learner }: { learner: Learner }) {
  const { t } = useTranslation(['auth', 'mobile'])
  const palette = usePalette()
  const devices = useDevices(learner)
  const revoke = useRevokeDevice(learner)
  const [revoked, setRevoked] = useState<string | null>(null)
  return (
    <Panel>
      <SectionTitle>{t('devicesTitle')}</SectionTitle>
      <Body muted>{t('devicesHelp')}</Body>
      <QueryState query={devices} loadingText={t('devicesLoading')} />
      {devices.data?.length === 0 && <Body muted>{t('devicesEmpty')}</Body>}
      {devices.data?.map((device) => (
        <View
          key={device.id}
          style={{
            gap: space(2),
            padding: space(3),
            borderRadius: radius.inset,
            backgroundColor: palette.raised,
          }}
        >
          <Text
            style={{ color: palette.text, fontSize: 16, fontWeight: '600' }}
          >
            {device.name}
          </Text>
          {device.current && (
            <MetaLabel tone="primary">{t('deviceCurrent')}</MetaLabel>
          )}
          <Body muted>
            {t('deviceDates', {
              added: new Date(device.createdAt),
              used: new Date(device.lastUsedAt),
            })}
          </Body>
          {device.current ? (
            <Body muted>{t('mobile:currentDeviceHelp')}</Body>
          ) : (
            <Button
              variant="outlined"
              label={t('revoke')}
              accessibilityLabel={t('revokeDevice', { name: device.name })}
              disabled={revoke.busy}
              onPress={() => {
                setRevoked(null)
                revoke.run(device, {
                  onSuccess: ({ name }) => setRevoked(name),
                })
              }}
            />
          )}
        </View>
      ))}
      {revoked && (
        <Message tone="success">
          {t('deviceRevoked', { name: revoked })}
        </Message>
      )}
      {revoke.isError && <RequestError error={revoke.error} />}
    </Panel>
  )
}
