import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Body,
  Button,
  Message,
  QueryState,
  Panel,
  SectionTitle,
  Text,
} from '../components/ui'
import type { Learner } from '../learning/queries'
import { radius, space, usePalette } from '../theme'
import { openPage } from './Markdown'
import { useAiAvailable, useCredentials } from './queries'

/**
 * Page of the provider keys on the site (`credentialsPath` of the web):
 * a key is typed, replaced and deleted there only, never in the app
 * (ADR 0004 amended, ADR 0006 « Précisions de T2 »).
 */
export const siteKeysPath = '/account/assistant'

/** The way to the keys page of the site, for the account and the screens. */
export function SiteKeysButton({ server }: { server: string }) {
  const { t } = useTranslation('mobile')
  return (
    <Button
      variant="outlined"
      label={t('keysOnSiteOpen')}
      hint={t('keysOnSiteHint')}
      onPress={() => openPage(`${server}${siteKeysPath}`)}
    />
  )
}

/**
 * « Assistant : clés de fournisseur » of an adult, read only: the name,
 * the provider and the dates of each key, as the site lists them. No part
 * of a key exists to show: the server keeps none (T2).
 */
export function KeysPanel({
  learner,
  server,
}: {
  learner: Learner
  server: string
}) {
  const { t } = useTranslation(['accounts', 'mobile'])
  const palette = usePalette()
  const available = useAiAvailable(learner)
  const keys = useCredentials(learner)
  return (
    <Panel>
      <SectionTitle>{t('keysTitle')}</SectionTitle>
      {available.data === false && (
        <Message tone="warning" live={false}>
          {t('grantUnavailable')}
        </Message>
      )}
      <Body muted>{t('mobile:keysOnSite')}</Body>
      <QueryState query={keys} loadingText={t('keysLoading')} />
      {keys.data?.length === 0 && <Body muted>{t('keysEmpty')}</Body>}
      {keys.data?.map((key) => (
        <View
          key={key.id}
          accessible
          style={{
            gap: space(1),
            padding: space(3),
            borderRadius: radius.inset,
            backgroundColor: palette.raised,
          }}
        >
          <Text
            style={{ color: palette.text, fontSize: 16, fontWeight: '600' }}
          >
            {key.label}
          </Text>
          <Body muted>
            {`${t(`provider_${key.provider}`)} · ${t('keyDates', {
              added: new Date(key.createdAt),
              verified: new Date(key.verifiedAt),
            })}`}
          </Body>
        </View>
      ))}
      <SiteKeysButton server={server} />
    </Panel>
  )
}
