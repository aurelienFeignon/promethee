import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  inventoryCategories,
  inventoryUnits,
  maxInventoryQuantity,
  maxItemLocationLength,
  maxItemNameLength,
  maxItemNoteLength,
  parseWholeNumber,
} from '@promethee/api-client'
import type {
  InventoryCategory,
  InventoryItem,
  InventoryItemInput,
  InventoryUnit,
} from '@promethee/api-client'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  Field,
  WriteError,
} from '../components/ui'

/**
 * Fields of an item, with the limits and the checks of the site
 * (`ItemFormDialog`): a name, a category, a unit fixed after the creation,
 * the initial quantity of a new item, an optional low-stock threshold, a
 * location and a note.
 */
export function ItemForm({
  item,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  /** The item to edit; none to create one. */
  item?: InventoryItem
  busy: boolean
  /** Error of the last write; the panel tells a conflict in its words. */
  error: unknown
  onSubmit: (values: InventoryItemInput) => void
  onCancel?: () => void
}) {
  const { t } = useTranslation(['inventory', 'common'])
  const [name, setName] = useState(item?.name ?? '')
  const [category, setCategory] = useState<InventoryCategory>(
    item?.category ?? 'FILAMENT',
  )
  const [unit, setUnit] = useState<InventoryUnit>(item?.unit ?? 'PIECE')
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 0))
  const [threshold, setThreshold] = useState(
    item?.lowStockThreshold?.toString() ?? '',
  )
  const [location, setLocation] = useState(item?.location ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  // The checks show once a save was tried, then follow the typing.
  const [submitted, setSubmitted] = useState(false)
  const amount = parseWholeNumber(quantity, 0, maxInventoryQuantity)
  const limit = parseWholeNumber(threshold, 0, maxInventoryQuantity)
  const invalidNumber = t('invalidNumber', { max: maxInventoryQuantity })
  const errors = {
    name: name.trim() ? null : t('missingName'),
    quantity: item || amount !== null ? null : invalidNumber,
    threshold: threshold === '' || limit !== null ? null : invalidNumber,
  }
  const shown = (message: string | null) => (submitted ? message : null)
  const labels = item
    ? { idle: 'common:save', busy: 'common:saving' }
    : { idle: 'create', busy: 'creating' }

  function submit() {
    setSubmitted(true)
    if (errors.name || errors.quantity || errors.threshold) return
    onSubmit({
      name,
      category,
      unit,
      quantity: amount ?? 0,
      lowStockThreshold: limit,
      location,
      note,
    })
  }

  return (
    <>
      <Field
        label={t('name')}
        value={name}
        maxLength={maxItemNameLength}
        editable={!busy}
        error={shown(errors.name)}
        onChangeText={setName}
      />
      <ChipGroup label={t('category')}>
        {inventoryCategories.map((option) => (
          <Chip
            key={option}
            label={t(`category${option}`)}
            checked={option === category}
            disabled={busy}
            onPress={() => setCategory(option)}
          />
        ))}
      </ChipGroup>
      {/* The unit gives its meaning to the stock and the journal. */}
      <ChipGroup label={t('unit')}>
        {inventoryUnits.map((option) => (
          <Chip
            key={option}
            label={t(`unit${option}`)}
            checked={option === unit}
            disabled={busy || Boolean(item)}
            onPress={() => setUnit(option)}
          />
        ))}
      </ChipGroup>
      {item && <Body muted>{t('unitFixed')}</Body>}
      {!item && (
        <Field
          label={t('initialQuantity')}
          value={quantity}
          keyboardType="number-pad"
          editable={!busy}
          help={t('initialQuantityHelp')}
          error={shown(errors.quantity)}
          onChangeText={(value) => setQuantity(value.trim())}
        />
      )}
      <Field
        label={t('lowStockThreshold')}
        value={threshold}
        keyboardType="number-pad"
        editable={!busy}
        help={t('thresholdHelp')}
        error={shown(errors.threshold)}
        onChangeText={(value) => setThreshold(value.trim())}
      />
      <Field
        label={t('locationLabel')}
        value={location}
        maxLength={maxItemLocationLength}
        editable={!busy}
        help={t('locationHelp')}
        onChangeText={setLocation}
      />
      <Field
        label={t('common:note')}
        value={note}
        maxLength={maxItemNoteLength}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
        editable={!busy}
        onChangeText={setNote}
      />
      <WriteError error={error} />
      <Button
        label={t(busy ? labels.busy : labels.idle)}
        disabled={busy}
        onPress={submit}
      />
      {onCancel && (
        <Button variant="text" label={t('common:cancel')} onPress={onCancel} />
      )}
    </>
  )
}
