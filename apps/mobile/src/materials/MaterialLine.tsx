import { useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  maxInventoryQuantity,
  maxMaterialNoteLength,
  parseWholeNumber,
} from '@promethee/api-client'
import type { MaterialStatus, ProjectMaterial } from '@promethee/api-client'
import {
  Body,
  Button,
  Field,
  Message,
  MetaLabel,
  WriteError,
} from '../components/ui'
import type { Tone } from '../components/ui'
import { conflictCurrent } from '../api'
import { useQuantity } from '../inventory/format'
import { monoFont, radius, space, usePalette } from '../theme'
import type { ProjectMaterialsState } from './queries'

/** The status is always written; the colour only reinforces it. */
const statusTone = {
  ok: 'success',
  low: 'warning',
  short: 'error',
} as const satisfies Record<MaterialStatus, Tone>

/**
 * A line of the bill: its status in words, the planned quantity, the
 * stock and what will be left. It is edited in place, opens its item or
 * leaves the bill. Its buttons wait while a write of the bill runs.
 */
export function MaterialLine({
  line,
  update,
  busy,
  editing,
  onEdit,
  onSaved,
  onOpenItem,
  onRemove,
  error,
}: {
  line: ProjectMaterial
  update: ProjectMaterialsState['update']
  /** A change, a removal or a use of the bill runs: nothing else starts. */
  busy: boolean
  editing: boolean
  onEdit: (open: boolean) => void
  onSaved: (line: ProjectMaterial) => void
  onOpenItem: () => void
  onRemove: () => void
  /** Error of the removal of this line. */
  error: unknown
}) {
  const { t } = useTranslation(['materials', 'common'])
  const palette = usePalette()
  const quantity = useQuantity()
  const { item } = line
  const name = { name: item.name }
  const meta = { color: palette.muted, fontFamily: monoFont }
  return (
    <View
      style={{
        gap: space(3),
        padding: space(3),
        borderWidth: 1,
        borderRadius: radius.inset,
        borderColor: palette.outline,
        backgroundColor: palette.raised,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ color: palette.text, fontSize: 18, fontWeight: '700' }}
      >
        {item.name}
      </Text>
      <MetaLabel tone={statusTone[line.status]}>
        {t(`status${line.status}`, {
          quantity: quantity(item.unit, line.shortage),
        })}
      </MetaLabel>
      <View style={{ gap: space(1) }}>
        <Text style={meta}>
          {t('planned', { quantity: quantity(item.unit, line.quantity) })}
        </Text>
        <Text style={meta}>
          {t('inStock', { quantity: quantity(item.unit, item.quantity) })}
        </Text>
        {line.status !== 'short' && (
          <Text style={meta}>
            {t('remaining', {
              quantity: quantity(item.unit, item.quantity - line.quantity),
            })}
          </Text>
        )}
      </View>
      {line.note && <Body muted>{line.note}</Body>}
      {editing ? (
        // A newer version, after a 409, fills the form again.
        <LineForm
          key={line.version}
          line={line}
          update={update}
          onClose={() => onEdit(false)}
          onSaved={onSaved}
        />
      ) : (
        <Button
          variant="outlined"
          label={t('common:edit')}
          accessibilityLabel={t('editLine', name)}
          disabled={busy}
          onPress={() => onEdit(true)}
        />
      )}
      <Button
        variant="text"
        label={t('openInInventory')}
        accessibilityLabel={t('openItem', name)}
        onPress={onOpenItem}
      />
      <Button
        variant="text"
        label={t('remove')}
        accessibilityLabel={t('removeLine', name)}
        disabled={busy}
        onPress={onRemove}
      />
      <WriteError error={error} />
    </View>
  )
}

/**
 * Planned quantity and note of a line, as `EditMaterialDialog` of the
 * site. After a 409 the form shows the newer values: the person makes the
 * change again.
 */
function LineForm({
  line,
  update,
  onClose,
  onSaved,
}: {
  line: ProjectMaterial
  update: ProjectMaterialsState['update']
  onClose: () => void
  onSaved: (line: ProjectMaterial) => void
}) {
  const { t } = useTranslation(['materials', 'common'])
  const quantity = useQuantity()
  const [amount, setAmount] = useState(String(line.quantity))
  const [note, setNote] = useState(line.note ?? '')
  const value = parseWholeNumber(amount, 1, maxInventoryQuantity)
  return (
    <>
      {conflictCurrent(update.error) && (
        <Message tone="warning">{t('editConflict')}</Message>
      )}
      <Field
        label={t('quantity')}
        value={amount}
        keyboardType="number-pad"
        editable={!update.busy}
        onChangeText={(text) => setAmount(text.trim())}
        help={t('inStock', {
          quantity: quantity(line.item.unit, line.item.quantity),
        })}
        error={
          value ? null : t('invalidQuantity', { max: maxInventoryQuantity })
        }
      />
      <Field
        label={t('common:note')}
        value={note}
        maxLength={maxMaterialNoteLength}
        editable={!update.busy}
        onChangeText={setNote}
      />
      <WriteError error={update.error} />
      <Button
        label={t(update.busy ? 'common:saving' : 'common:save')}
        disabled={!value || update.busy}
        onPress={() =>
          update.run({ line, quantity: value!, note }, { onSuccess: onSaved })
        }
      />
      <Button variant="text" label={t('common:cancel')} onPress={onClose} />
    </>
  )
}
