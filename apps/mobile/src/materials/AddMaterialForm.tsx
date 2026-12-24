import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  maxInventoryQuantity,
  maxInventorySearch,
  maxMaterialNoteLength,
  parseWholeNumber,
} from '@promethee/api-client'
import type { InventoryItem, ProjectMaterial } from '@promethee/api-client'
import {
  Body,
  Button,
  Choice,
  Field,
  Message,
  Panel,
  QueryState,
  SectionTitle,
  WriteError,
} from '../components/ui'
import { conflictCurrent } from '../api'
import { useQuantity } from '../inventory/format'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { useDebouncedSearch } from '../search'
import { space } from '../theme'
import { useItemChoices } from './queries'
import type { ProjectMaterialsState } from './queries'

/** Items offered at once in the selector; a search narrows the others. */
const shownChoices = 10

/**
 * Adds an inventory item to the bill, as `AddMaterialForm` of the site:
 * the items not listed yet, searched by name, the planned quantity and a
 * note. The items are read once the field is first used, and the search
 * reaches the API after the same pause as the inventory filters.
 */
export function AddMaterialForm({
  learner,
  add,
  listed,
  navigate,
  onAdded,
}: {
  learner: Learner
  add: ProjectMaterialsState['add']
  /** Items already in the bill, left out of the choices. */
  listed: ReadonlySet<string>
  navigate: Navigate
  onAdded: (line: ProjectMaterial) => void
}) {
  const { t } = useTranslation(['materials', 'common', 'mobile'])
  const quantity = useQuantity()
  const [input, setInput] = useState('')
  const [search] = useDebouncedSearch(input)
  const [active, setActive] = useState(false)
  const [item, setItem] = useState<InventoryItem | null>(null)
  const [amount, setAmount] = useState('1')
  const [note, setNote] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const choices = useItemChoices(learner, search, active)
  const value = parseWholeNumber(amount, 1, maxInventoryQuantity)
  const options =
    choices.data?.entries.filter(
      ({ id }) => !listed.has(id) && id !== item?.id,
    ) ?? []
  const shown = [...(item ? [item] : []), ...options.slice(0, shownChoices)]
  const emptyInventory =
    !search && !choices.isPlaceholderData && choices.data?.entries.length === 0
  const conflict = conflictCurrent<ProjectMaterial>(add.error)
  function submit() {
    setSubmitted(true)
    if (!item || !value) return
    add.run(
      { itemId: item.id, quantity: value, note },
      {
        onSuccess(line) {
          setItem(null)
          setInput('')
          setAmount('1')
          setNote('')
          setSubmitted(false)
          onAdded(line)
        },
      },
    )
  }
  return (
    <Panel>
      <SectionTitle>{t('addTitle')}</SectionTitle>
      <Field
        label={t('item')}
        value={input}
        maxLength={maxInventorySearch}
        help={t('itemHelp')}
        onFocus={() => setActive(true)}
        onChangeText={(text) => {
          setActive(true)
          setInput(text)
        }}
      />
      {active && <QueryState query={choices} loadingText={t('searching')} />}
      {shown.length > 0 && (
        <View accessibilityRole="radiogroup" style={{ gap: space(2) }}>
          {shown.map((option) => (
            <Choice
              key={option.id}
              badge={option.name.charAt(0).toUpperCase()}
              checked={option.id === item?.id}
              disabled={add.busy}
              label={t('itemOption', {
                name: option.name,
                quantity: quantity(option.unit, option.quantity),
              })}
              onPress={() => {
                setItem(option)
                add.reset()
              }}
            />
          ))}
        </View>
      )}
      {options.length > shownChoices && (
        <Body muted>
          {t('mobile:moreChoices', { count: options.length - shownChoices })}
        </Body>
      )}
      {emptyInventory ? (
        <>
          <Body muted>{t('emptyInventory')}</Body>
          <Button
            variant="outlined"
            label={t('openInventory')}
            onPress={() => navigate({ name: 'inventory' })}
          />
        </>
      ) : (
        choices.data && shown.length === 0 && <Body muted>{t('noMatch')}</Body>
      )}
      {submitted && !item && <Message tone="error">{t('chooseItem')}</Message>}
      <Field
        label={t('quantity')}
        value={amount}
        keyboardType="number-pad"
        editable={!add.busy}
        onChangeText={(text) => setAmount(text.trim())}
        help={
          item
            ? t('quantityUnit', { unit: t(`inventory:unit${item.unit}`) })
            : undefined
        }
        error={
          submitted && !value
            ? t('invalidQuantity', { max: maxInventoryQuantity })
            : null
        }
      />
      <Field
        label={t('common:note')}
        value={note}
        maxLength={maxMaterialNoteLength}
        editable={!add.busy}
        onChangeText={setNote}
      />
      {conflict && (
        <Message tone="warning">
          {t('alreadyListed', { name: conflict.item.name })}
        </Message>
      )}
      <WriteError error={add.error} />
      <Button
        label={t(add.busy ? 'adding' : 'add')}
        disabled={add.busy}
        onPress={submit}
      />
    </Panel>
  )
}
