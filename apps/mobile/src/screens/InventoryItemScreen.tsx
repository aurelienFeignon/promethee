import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { adjustmentReasons, maxInventoryQuantity } from '@promethee/api-client'
import type { AdjustmentReason, InventoryItem } from '@promethee/api-client'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  Field,
  Message,
  PageControls,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  Wrap,
} from '../components/ui'
import { parseWholeNumber, useQuantity } from '../inventory/format'
import { ItemForm } from '../inventory/ItemForm'
import { ItemSummary } from '../inventory/ItemSummary'
import {
  conflictItem,
  useInventoryItem,
  useItemHistory,
  useItemWrites,
} from '../inventory/queries'
import { useLanguage } from '../learning/queries'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { radius, space, usePalette } from '../theme'

type Writes = ReturnType<typeof useItemWrites>
type Action = 'adjust' | 'edit' | 'history' | 'delete'

/**
 * Page of an item: what its card shows on the site, and the actions of its
 * dialogs (adjust the stock, edit, history, delete), one open at a time.
 * The item is the state last read in a list or a bill, or returned by a
 * write; after a 409, the page shows the newer state the API sent back.
 */
export function InventoryItemScreen({
  learner,
  itemId,
  navigate,
}: {
  learner: Learner
  itemId: string
  navigate: Navigate
}) {
  const { t } = useTranslation(['inventory', 'common', 'errors'])
  const quantity = useQuantity()
  const item = useInventoryItem(learner, itemId).data
  const writes = useItemWrites(learner, itemId)
  const [opened, setOpened] = useState<Action | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<string | null>(null)
  const toInventory = (
    <Button
      variant="outlined"
      label={t('title')}
      onPress={() => navigate({ name: 'inventory' })}
    />
  )
  if (deleted)
    return (
      <>
        <Message tone="success">{t('itemDeleted', { name: deleted })}</Message>
        {toInventory}
      </>
    )
  if (!item)
    return (
      <>
        <Message tone="error">{t('errors:NOT_FOUND')}</Message>
        {toInventory}
      </>
    )
  const done = (message: string) => {
    setOpened(null)
    setNotice(message)
  }
  const open = (action: Action) => {
    setNotice(null)
    writes.update.reset()
    writes.adjust.reset()
    writes.remove.reset()
    setOpened(opened === action ? null : action)
  }
  const actions = [
    { action: 'adjust', label: t('adjust'), name: 'adjustItem' },
    { action: 'edit', label: t('common:edit'), name: 'editItem' },
    { action: 'history', label: t('history'), name: 'historyItem' },
    { action: 'delete', label: t('delete'), name: 'deleteItem' },
  ] as const

  return (
    <>
      <Panel>
        <ItemSummary item={item} page />
      </Panel>
      {notice && <Message tone="success">{notice}</Message>}
      <Wrap>
        {actions.map(({ action, label, name }) => (
          <Button
            key={action}
            variant={opened === action ? 'contained' : 'outlined'}
            label={label}
            accessibilityLabel={t(name, { name: item.name })}
            onPress={() => open(action)}
          />
        ))}
      </Wrap>
      {opened === 'adjust' && (
        <AdjustPanel
          item={item}
          adjust={writes.adjust}
          onClose={() => setOpened(null)}
          onAdjusted={(adjusted) =>
            done(
              t('itemAdjusted', {
                name: adjusted.name,
                quantity: quantity(adjusted.unit, adjusted.quantity),
              }),
            )
          }
        />
      )}
      {opened === 'edit' && (
        <EditPanel
          item={item}
          update={writes.update}
          onClose={() => setOpened(null)}
          onSaved={(saved) => done(t('itemUpdated', { name: saved.name }))}
        />
      )}
      {opened === 'history' && <HistoryPanel learner={learner} item={item} />}
      {opened === 'delete' && (
        <Panel>
          <SectionTitle tone="warning">
            {t('deleteTitle', { name: item.name })}
          </SectionTitle>
          {conflictItem(writes.remove.error) && (
            <Message tone="warning">
              {t('deleteConflict', {
                quantity: quantity(item.unit, item.quantity),
              })}
            </Message>
          )}
          <Body>{t('deleteBody')}</Body>
          <WriteError mutation={writes.remove} />
          <Button
            label={t(writes.remove.busy ? 'deleting' : 'confirmDelete')}
            disabled={writes.remove.busy}
            onPress={() =>
              writes.remove.run(item.version, {
                onSuccess: () => setDeleted(item.name),
              })
            }
          />
          <Button
            variant="text"
            label={t('common:cancel')}
            onPress={() => setOpened(null)}
          />
        </Panel>
      )}
    </>
  )
}

/** Error of a write, a conflict excepted: the panel tells it in its words. */
function WriteError({ mutation }: { mutation: { error: unknown } }) {
  return mutation.error != null && !conflictItem(mutation.error) ? (
    <RequestError error={mutation.error} />
  ) : null
}

const defaultReason = { add: 'PURCHASE', remove: 'USE' } as const
type Direction = keyof typeof defaultReason

/**
 * Adds or removes a quantity with a reason, as `AdjustDialog` of the site.
 * After a 409 the page shows the newer stock and the entry stays, for the
 * person to confirm again.
 */
function AdjustPanel({
  item,
  adjust,
  onClose,
  onAdjusted,
}: {
  item: InventoryItem
  adjust: Writes['adjust']
  onClose: () => void
  onAdjusted: (item: InventoryItem) => void
}) {
  const { t } = useTranslation(['inventory', 'common'])
  const quantity = useQuantity()
  const [direction, setDirection] = useState<Direction>('add')
  const [reason, setReason] = useState<AdjustmentReason>(defaultReason.add)
  const [amount, setAmount] = useState('1')
  const [note, setNote] = useState('')
  const value = parseWholeNumber(amount, 1, maxInventoryQuantity)
  const delta = (direction === 'add' ? 1 : -1) * (value ?? 0)
  const result = item.quantity + delta
  const belowZero = value !== null && result < 0
  const blocked = value === null || belowZero || adjust.busy
  return (
    <Panel>
      <SectionTitle>{t('adjustTitle', { name: item.name })}</SectionTitle>
      {conflictItem(adjust.error) && (
        <Message tone="warning">
          {t('adjustConflict', {
            quantity: quantity(item.unit, item.quantity),
          })}
        </Message>
      )}
      <ChipGroup label={t('direction')}>
        {(['add', 'remove'] as const).map((option) => (
          <Chip
            key={option}
            label={`${option === 'add' ? '+' : '−'} ${t(option)}`}
            checked={option === direction}
            onPress={() => {
              setDirection(option)
              setReason(defaultReason[option])
            }}
          />
        ))}
      </ChipGroup>
      <Field
        label={t('amount')}
        value={amount}
        keyboardType="number-pad"
        editable={!adjust.busy}
        onChangeText={(text) => setAmount(text.trim())}
        error={
          value === null
            ? t('invalidNumber', { max: maxInventoryQuantity })
            : belowZero
              ? t('belowZero', {
                  quantity: quantity(item.unit, item.quantity),
                })
              : null
        }
        help={t('newQuantity', { quantity: quantity(item.unit, result) })}
      />
      <ChipGroup label={t('reason')}>
        {adjustmentReasons.map((option) => (
          <Chip
            key={option}
            label={t(`reason${option}`)}
            checked={option === reason}
            onPress={() => setReason(option)}
          />
        ))}
      </ChipGroup>
      <Field
        label={t('common:note')}
        value={note}
        maxLength={500}
        editable={!adjust.busy}
        onChangeText={setNote}
      />
      <WriteError mutation={adjust} />
      <Button
        label={t(adjust.busy ? 'adjusting' : 'confirmAdjust')}
        disabled={blocked}
        onPress={() =>
          adjust.run(
            { version: item.version, delta, reason, note },
            { onSuccess: (adjusted) => onAdjusted(adjusted.item) },
          )
        }
      />
      <Button variant="text" label={t('common:cancel')} onPress={onClose} />
    </Panel>
  )
}

/**
 * The fields of the item, as `ItemFormDialog` of the site. After a 409 the
 * form shows the newer values: the person makes the change again.
 */
function EditPanel({
  item,
  update,
  onClose,
  onSaved,
}: {
  item: InventoryItem
  update: Writes['update']
  onClose: () => void
  onSaved: (item: InventoryItem) => void
}) {
  const { t } = useTranslation('inventory')
  // A new key fills the form again with the newer values of a conflict.
  const [version, setVersion] = useState(item.version)
  return (
    <Panel>
      <SectionTitle>{t('editTitle')}</SectionTitle>
      {conflictItem(update.error) && (
        <Message tone="warning">{t('editConflict')}</Message>
      )}
      <ItemForm
        key={version}
        item={item}
        busy={update.busy}
        error={conflictItem(update.error) ? null : update.error}
        onCancel={onClose}
        onSubmit={({ name, category, lowStockThreshold, location, note }) =>
          update.run(
            {
              name,
              category,
              lowStockThreshold,
              location,
              note,
              version: item.version,
            },
            {
              onSuccess: onSaved,
              onError(error) {
                const current = conflictItem(error)
                if (current) setVersion(current.version)
              },
            },
          )
        }
      />
    </Panel>
  )
}

/** Journal of an item, newest first, page by page. */
function HistoryPanel({
  learner,
  item,
}: {
  learner: Learner
  item: InventoryItem
}) {
  const { t } = useTranslation('inventory')
  const palette = usePalette()
  const quantity = useQuantity()
  const language = useLanguage()
  const [page, setPage] = useState(1)
  const history = useItemHistory(learner, item.id, page)
  const dates = useMemo(
    () =>
      new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [language],
  )
  return (
    <Panel>
      <SectionTitle>{t('historyTitle', { name: item.name })}</SectionTitle>
      <QueryState query={history} loadingText={t('loadingHistory')} />
      {history.data?.entries.length === 0 && (
        <Body muted>{t('historyEmpty')}</Body>
      )}
      {history.data?.entries.map((entry) => (
        <View
          key={entry.id}
          style={{
            gap: space(1),
            padding: space(3),
            borderRadius: radius.inset,
            backgroundColor: palette.raised,
          }}
        >
          <Text
            style={{ color: palette.text, fontSize: 16, fontWeight: '700' }}
          >
            {t('historyChange', {
              change: quantity(item.unit, entry.delta, true),
              reason: t(`reason${entry.reason}`),
            })}
          </Text>
          <Body muted>
            {t('historyAfter', {
              quantity: quantity(item.unit, entry.quantityAfter),
            })}
          </Body>
          <Body muted>
            {t('historyBy', {
              name: entry.author ?? t('deletedProfile'),
              date: dates.format(new Date(entry.createdAt)),
            })}
          </Body>
          {entry.note && <Body>{entry.note}</Body>}
        </View>
      ))}
      <PageControls
        page={page}
        hasMore={history.data?.hasMore ?? false}
        onPageChange={setPage}
      />
    </Panel>
  )
}
