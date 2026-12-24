import { useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  ConflictError,
  InsufficientStockError,
  maxInventoryQuantity,
  maxInventorySearch,
} from '@promethee/api-client'
import type {
  InventoryItem,
  MaterialShortage,
  MaterialStatus,
  ProjectMaterial,
} from '@promethee/api-client'
import {
  Body,
  Button,
  Choice,
  Field,
  Message,
  MetaLabel,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
} from '../components/ui'
import type { Tone } from '../components/ui'
import { parseWholeNumber, useQuantity } from '../inventory/format'
import { useOpenItem } from '../inventory/queries'
import { useLanguage } from '../learning/queries'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { useDebouncedSearch } from '../search'
import { monoFont, radius, space, usePalette } from '../theme'
import { useItemChoices } from './queries'
import type { ProjectMaterialsState } from './queries'

/** The status is always written; the colour only reinforces it. */
const statusTone = {
  ok: 'success',
  low: 'warning',
  short: 'error',
} as const satisfies Record<MaterialStatus, Tone>

/** Items offered at once in the selector; a search narrows the others. */
export const shownChoices = 10

type Notice = { tone: 'success' | 'warning'; text: string }

/** « A, B et C » in the interface language, where Intl allows it. */
function joinNames(language: string, names: string[]) {
  return typeof Intl.ListFormat === 'function'
    ? new Intl.ListFormat(language, { type: 'conjunction' }).format(names)
    : names.join(', ')
}

/**
 * Bill of materials of a project, as `ProjectMaterials` of the site: each
 * line tells its status in words, the planned quantity and the stock. A
 * line is edited in place, opens its item or leaves the bill; the use of
 * the material and the addition of an item are panels of the section.
 */
export function ProjectMaterials({
  learner,
  state,
  projectTitle,
  navigate,
}: {
  learner: Learner
  /** The bill and its writes, read by the screen along with the project. */
  state: ProjectMaterialsState
  projectTitle: string
  navigate: Navigate
}) {
  const { t } = useTranslation('materials')
  const language = useLanguage()
  const palette = usePalette()
  const quantity = useQuantity()
  const { bill, remove } = state
  const openItem = useOpenItem(learner, navigate)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [consuming, setConsuming] = useState(false)
  const entries = bill.data?.entries
  const short = entries?.filter(({ status }) => status === 'short') ?? []
  const listed = new Set(entries?.map(({ item }) => item.id))
  const failed = remove.isError ? remove.variables?.id : undefined
  const success = (text: string) => setNotice({ tone: 'success', text })

  return (
    <>
      <SectionTitle>{t('title')}</SectionTitle>
      <Body muted>{t('summary')}</Body>
      <QueryState query={bill} loadingText={t('loading')} />
      {notice && <Message tone={notice.tone}>{notice.text}</Message>}
      {entries?.length === 0 && (
        <Panel>
          <Body>{t('empty')}</Body>
          <Body muted>{t('emptyDetail')}</Body>
        </Panel>
      )}
      {entries && entries.length > 0 && (
        <View accessible accessibilityLiveRegion="polite">
          <Text
            style={{
              color: short.length ? palette.warning : palette.success,
              fontSize: 16,
              fontWeight: '700',
            }}
          >
            {t('count', { count: entries.length })}
            {' · '}
            {short.length
              ? t('shortTotal', {
                  count: short.length,
                  list: joinNames(
                    language,
                    short.map(({ item, shortage }) =>
                      t('shortItem', {
                        name: item.name,
                        quantity: quantity(item.unit, shortage),
                      }),
                    ),
                  ),
                })
              : t('allCovered')}
          </Text>
        </View>
      )}
      {entries?.map((line) => (
        <MaterialLine
          key={line.id}
          line={line}
          state={state}
          editing={editing === line.id}
          onEdit={(open) => {
            setNotice(null)
            state.update.reset()
            setEditing(open ? line.id : null)
          }}
          onSaved={(saved) => {
            setEditing(null)
            success(t('updated', { name: saved.item.name }))
          }}
          onOpenItem={() => openItem(line.item)}
          onRemove={() => {
            setNotice(null)
            remove.run(line, {
              onSuccess: () => success(t('removed', { name: line.item.name })),
              onError(error) {
                if (error instanceof ConflictError)
                  setNotice({
                    tone: 'warning',
                    text: t('removeConflict', { name: line.item.name }),
                  })
              },
            })
          }}
          error={failed === line.id ? remove.error : null}
        />
      ))}
      {entries && entries.length > 0 && !consuming && (
        <Button
          label={t('consume')}
          onPress={() => {
            setNotice(null)
            state.consume.reset()
            setConsuming(true)
          }}
        />
      )}
      {entries && consuming && (
        <ConsumePanel
          lines={entries}
          projectTitle={projectTitle}
          consume={state.consume}
          onClose={() => setConsuming(false)}
          onConsumed={(count) => {
            setConsuming(false)
            success(t('consumed', { count }))
          }}
        />
      )}
      {bill.data && (
        <AddMaterialForm
          learner={learner}
          add={state.add}
          listed={listed}
          navigate={navigate}
          onAdded={(line) => success(t('added', { name: line.item.name }))}
        />
      )}
    </>
  )
}

function MaterialLine({
  line,
  state,
  editing,
  onEdit,
  onSaved,
  onOpenItem,
  onRemove,
  error,
}: {
  line: ProjectMaterial
  state: ProjectMaterialsState
  editing: boolean
  onEdit: (open: boolean) => void
  onSaved: (line: ProjectMaterial) => void
  onOpenItem: () => void
  onRemove: () => void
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
        <LineForm
          line={line}
          update={state.update}
          onClose={() => onEdit(false)}
          onSaved={onSaved}
        />
      ) : (
        <Button
          variant="outlined"
          label={t('common:edit')}
          accessibilityLabel={t('editLine', name)}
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
        disabled={state.remove.busy}
        onPress={onRemove}
      />
      {error != null && !(error instanceof ConflictError) && (
        <RequestError error={error} />
      )}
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
  const conflict = update.error instanceof ConflictError
  return (
    <>
      {conflict && <Message tone="warning">{t('editConflict')}</Message>}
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
        maxLength={500}
        editable={!update.busy}
        onChangeText={setNote}
      />
      {update.isError && !conflict && <RequestError error={update.error} />}
      <Button
        label={t(update.busy ? 'common:saving' : 'common:save')}
        disabled={!value || update.busy}
        onPress={() =>
          update.run(
            { line, quantity: value!, note },
            {
              onSuccess: onSaved,
              onError(error) {
                if (!(error instanceof ConflictError)) return
                const current = error.current as ProjectMaterial
                setAmount(String(current.quantity))
                setNote(current.note ?? '')
              },
            },
          )
        }
      />
      <Button variant="text" label={t('common:cancel')} onPress={onClose} />
    </>
  )
}

/** Lines the stock covers: the only ones offered for use. */
const coverable = (
  lines: ProjectMaterial[],
  blocked?: ReadonlyMap<string, MaterialShortage>,
) => lines.filter(({ id, status }) => status !== 'short' && !blocked?.has(id))

/**
 * Uses the planned quantity of the ticked lines, all or nothing, as
 * `ConsumeDialog` of the site. The request carries the versions shown:
 * after a 409 the panel shows the bill returned and keeps the choices still
 * possible, to confirm again. A line the stock no longer covers stays out,
 * with the detail the API returned.
 */
function ConsumePanel({
  lines,
  projectTitle,
  consume,
  onClose,
  onConsumed,
}: {
  lines: ProjectMaterial[]
  projectTitle: string
  consume: ProjectMaterialsState['consume']
  onClose: () => void
  onConsumed: (count: number) => void
}) {
  const { t } = useTranslation(['materials', 'common'])
  const quantity = useQuantity()
  // Lines refused for lack of stock, with the detail of the API.
  const [blocked, setBlocked] = useState<ReadonlyMap<string, MaterialShortage>>(
    new Map(),
  )
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(coverable(lines).map(({ id }) => id)),
  )
  const chosen = coverable(lines, blocked).filter(({ id }) => selected.has(id))
  const keep = (still: (id: string) => boolean) =>
    setSelected((previous) => new Set([...previous].filter(still)))
  const refused = [...blocked.values()]
  const conflict = consume.error instanceof ConflictError
  const otherError =
    consume.isError &&
    !conflict &&
    !(consume.error instanceof InsufficientStockError)
  function confirm() {
    consume.run(
      {
        materials: chosen.map(({ id, version, item }) => ({
          id,
          version,
          itemVersion: item.version,
        })),
      },
      {
        onSuccess: () => onConsumed(chosen.length),
        onError(error) {
          if (error instanceof ConflictError) {
            const current = error.current as { entries: ProjectMaterial[] }
            setBlocked(new Map())
            const still = new Set(
              coverable(current.entries).map(({ id }) => id),
            )
            keep((id) => still.has(id))
          }
          if (error instanceof InsufficientStockError) {
            const missing = new Map(
              error.shortages.map((shortage) => [
                shortage.materialId,
                shortage,
              ]),
            )
            setBlocked((previous) => new Map([...previous, ...missing]))
            keep((id) => !missing.has(id))
          }
        },
      },
    )
  }
  return (
    <Panel>
      <SectionTitle>
        {t('consumeTitle', { project: projectTitle })}
      </SectionTitle>
      <Body>{t('consumeIntro')}</Body>
      {conflict && <Message tone="warning">{t('consumeConflict')}</Message>}
      {refused.length > 0 && (
        <Message tone="warning">
          {[
            t('consumeRefused', { count: refused.length }),
            ...refused.map((shortage) =>
              t('refusedLine', {
                name: shortage.name,
                available: quantity(shortage.unit, shortage.available),
                required: quantity(shortage.unit, shortage.required),
              }),
            ),
          ].join('\n')}
        </Message>
      )}
      <View accessibilityLabel={t('consumeChoices')} style={{ gap: space(2) }}>
        <Body>{t('consumeChoices')}</Body>
        {lines.map((line) => {
          const { item } = line
          const shortage =
            line.status === 'short'
              ? line.shortage
              : blocked.get(line.id)?.shortage
          const available = shortage === undefined
          const checked = available && selected.has(line.id)
          return (
            <Choice
              key={line.id}
              role="checkbox"
              badge=""
              checked={checked}
              disabled={!available || consume.busy}
              label={t('consumeLine', {
                name: item.name,
                quantity: quantity(item.unit, line.quantity),
              })}
              detail={
                available
                  ? t('consumeStock', {
                      before: quantity(item.unit, item.quantity),
                      after: quantity(item.unit, item.quantity - line.quantity),
                    })
                  : t('consumeShort', {
                      quantity: quantity(item.unit, shortage),
                    })
              }
              onPress={() =>
                setSelected((previous) => {
                  const next = new Set(previous)
                  if (checked) next.delete(line.id)
                  else next.add(line.id)
                  return next
                })
              }
            />
          )
        })}
      </View>
      <View accessible accessibilityLiveRegion="polite">
        <Body>{t('consumeSummary', { count: chosen.length })}</Body>
      </View>
      {otherError && <RequestError error={consume.error} />}
      <Button
        label={t(consume.busy ? 'consuming' : 'confirmConsume')}
        disabled={chosen.length === 0 || consume.busy}
        onPress={confirm}
      />
      <Button variant="text" label={t('common:cancel')} onPress={onClose} />
    </Panel>
  )
}

/**
 * Adds an inventory item to the bill, as `AddMaterialForm` of the site:
 * the items not listed yet, searched by name, the planned quantity and a
 * note. The items are read once the field is first used, and the search
 * reaches the API after the same pause as the inventory filters.
 */
function AddMaterialForm({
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
  const conflict =
    add.error instanceof ConflictError
      ? (add.error.current as ProjectMaterial)
      : null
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
        maxLength={500}
        editable={!add.busy}
        onChangeText={setNote}
      />
      {conflict && (
        <Message tone="warning">
          {t('alreadyListed', { name: conflict.item.name })}
        </Message>
      )}
      {add.isError && !conflict && <RequestError error={add.error} />}
      <Button
        label={t(add.busy ? 'adding' : 'add')}
        disabled={add.busy}
        onPress={submit}
      />
    </Panel>
  )
}
