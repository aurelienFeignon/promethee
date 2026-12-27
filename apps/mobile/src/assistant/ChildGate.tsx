import { useState } from 'react'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { assistantNotice, maxParentCodeInput } from '@promethee/api-client'
import { Body, Button, Field, Message, SectionTitle } from '../components/ui'
import { useLanguage } from '../learning/queries'
import type { Navigate } from '../navigation'
import { radius, space, usePalette } from '../theme'

/**
 * The cards of a child's assistant (ADR 0006, T5), as the site's
 * `ChildGate`: each stands in for the conversation, with no field to
 * write in, until the API lets the child write.
 */

/**
 * « Urgences » and « IA et données », in sight whatever the state or the
 * refusal. Both pages open in the app: they need neither the network nor
 * Cloudflare Access.
 */
export function ChildHelpLinks({ navigate }: { navigate: Navigate }) {
  const { t } = useTranslation('assistant')
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
      <Button
        variant="text"
        tone="error"
        label={t('emergencyLink')}
        onPress={() => navigate({ name: 'emergency' })}
      />
      <Button
        variant="text"
        label={t('aiDataLink')}
        onPress={() => navigate({ name: 'aiData' })}
      />
    </View>
  )
}

/** A raised card that stands in for the conversation. */
function GateCard({ children }: { children: ReactNode }) {
  const palette = usePalette()
  return (
    <View
      style={{
        gap: space(3),
        padding: space(4),
        borderRadius: radius.card,
        backgroundColor: palette.raised,
      }}
    >
      {children}
    </View>
  )
}

/**
 * No parent opened the assistant: a card, with no field. `closed` tells
 * that it was just closed during an answer.
 */
export function LockedCard({ closed }: { closed: boolean }) {
  const { t } = useTranslation('assistant')
  return (
    <GateCard>
      {closed && <Message tone="warning">{t('childClosed')}</Message>}
      <Body>{t('childLocked')}</Body>
    </GateCard>
  )
}

/**
 * The session the API closed, after an escalation or in another sign-in
 * (AUTONOMOUS mode): no field, a new session on request.
 */
export function SessionEndedCard({ onRestart }: { onRestart: () => void }) {
  const { t } = useTranslation('assistant')
  return (
    <GateCard>
      <Message>{t('childSessionEnded')}</Message>
      <Button variant="outlined" label={t('newSession')} onPress={onRestart} />
    </GateCard>
  )
}

/**
 * The child's own agreement to the notice of the site, in its version,
 * before its first conversation.
 */
export function AssentCard({
  onAssent,
  busy,
  problem,
}: {
  onAssent: () => void
  busy: boolean
  problem: ReactNode
}) {
  const { t } = useTranslation('assistant')
  const paragraphs = assistantNotice.child[useLanguage()]
  return (
    <GateCard>
      <SectionTitle>{t('childAssentTitle')}</SectionTitle>
      {paragraphs.map((paragraph) => (
        <Body key={paragraph}>{paragraph}</Body>
      ))}
      {problem}
      <Button label={t('childAssent')} disabled={busy} onPress={onAssent} />
    </GateCard>
  )
}

/**
 * WITH_ADULT mode: a session starts once the adult typed the parent code
 * on the child's phone. The code lives in this field only: hidden, out of
 * the autofill and the suggestions of the keyboard, emptied as soon as it
 * is sent, never written nor kept by a query.
 */
export function ParentCodeGate({
  onStart,
  busy,
  problem,
}: {
  onStart: (code: string) => void
  busy: boolean
  problem: ReactNode
}) {
  const { t } = useTranslation('assistant')
  const [code, setCode] = useState('')
  const start = () => {
    const typed = code
    setCode('')
    onStart(typed)
  }
  return (
    <GateCard>
      <Body>{t('childCodeHelp')}</Body>
      {problem}
      <Field
        label={t('childCodeLabel')}
        value={code}
        onChangeText={setCode}
        secureTextEntry
        keyboardType="number-pad"
        autoComplete="off"
        importantForAutofill="no"
        autoCorrect={false}
        autoCapitalize="none"
        maxLength={maxParentCodeInput}
      />
      <Button
        label={t('childStart')}
        disabled={busy || !code}
        onPress={start}
      />
    </GateCard>
  )
}
