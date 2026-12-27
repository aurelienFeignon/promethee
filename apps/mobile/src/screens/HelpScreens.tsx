import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  aiDataSections,
  emergencyByText,
  emergencyConduct,
  emergencyNumbers,
} from '@promethee/api-client'
import type { EmergencyNumber } from '@promethee/api-client'
import { Body, Button, Message, Panel, SectionTitle } from '../components/ui'
import { tryOpen } from '../links'
import { space } from '../theme'

/**
 * « Urgences », as the site's page (ADR 0006, T5): what to do at once,
 * then the free numbers, in the order of A7. It lives in the app, read
 * without the network nor Cloudflare Access, which the browser of the
 * phone may not have passed; each number opens the phone or the texts.
 * A device that cannot call nor text (a tablet) says so, with the number
 * to dial on another phone.
 */
export function EmergencyScreen() {
  const { t } = useTranslation(['assistant', 'mobile'])
  /** The number this device could not call or text. */
  const [failed, setFailed] = useState<EmergencyNumber | null>(null)
  const reach = async (number: EmergencyNumber) => {
    setFailed(null)
    const scheme = emergencyByText(number) ? 'sms' : 'tel'
    if (!(await tryOpen(`${scheme}:${number}`))) setFailed(number)
  }
  return (
    <Panel>
      <Body>{t('emergencyLead')}</Body>
      {/* What to do at once comes before the numbers. */}
      <SectionTitle>{t('emergencyConductTitle')}</SectionTitle>
      {emergencyConduct.map((key) => (
        <Body key={key}>{t(key)}</Body>
      ))}
      <Body>{t('emergencyHelp')}</Body>
      {emergencyNumbers.map((number) => {
        const byText = emergencyByText(number)
        const name = t(`call_${number}`)
        return (
          <Button
            key={number}
            variant="outlined"
            label={`${number} · ${name}`}
            accessibilityLabel={t(byText ? 'textLabel' : 'callLabel', {
              number,
              name,
            })}
            onPress={() => void reach(number)}
          />
        )
      })}
      {failed && (
        <Message tone="error">
          {t(
            emergencyByText(failed)
              ? 'mobile:emergencyTextFailed'
              : 'mobile:emergencyCallFailed',
            { number: failed },
          )}
        </Message>
      )}
      <Body muted>{t('emergencyChecked')}</Body>
    </Panel>
  )
}

/** « IA et données »: the public statement of the child's assistant. */
export function AiDataScreen() {
  const { t } = useTranslation('assistant')
  return (
    <Panel>
      <Body muted>{t('aiDataSummary')}</Body>
      {aiDataSections.map((section) => (
        <View key={section} style={{ gap: space(1) }}>
          <SectionTitle>{t(`aiData_${section}_title`)}</SectionTitle>
          <Body>{t(`aiData_${section}_body`)}</Body>
        </View>
      ))}
    </Panel>
  )
}
