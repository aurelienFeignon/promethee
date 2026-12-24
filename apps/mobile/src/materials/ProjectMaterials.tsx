import { useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Body,
  Button,
  Message,
  Panel,
  QueryState,
  SectionTitle,
} from '../components/ui'
import { conflictCurrent } from '../api'
import { useQuantity } from '../inventory/format'
import { useOpenItem } from '../inventory/queries'
import { useLanguage } from '../learning/queries'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { usePalette } from '../theme'
import { AddMaterialForm } from './AddMaterialForm'
import { ConsumePanel } from './ConsumePanel'
import { MaterialLine } from './MaterialLine'
import type { ProjectMaterialsState } from './queries'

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
 * Nothing else starts while a line is changed or removed, or the material
 * used.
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
  const { bill, update, remove, consume } = state
  const openItem = useOpenItem(learner, navigate)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [consuming, setConsuming] = useState(false)
  const entries = bill.data?.entries
  const hasLines = Boolean(entries?.length)
  const short = entries?.filter(({ status }) => status === 'short') ?? []
  const listed = new Set(entries?.map(({ item }) => item.id))
  const failed = remove.isError ? remove.variables?.id : undefined
  const busy = update.busy || remove.busy || consume.busy
  const success = (text: string) => setNotice({ tone: 'success', text })
  /** A new action clears the outcome of the previous one. */
  const start = (mutation: { reset: () => void }) => {
    setNotice(null)
    mutation.reset()
  }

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
      {entries && hasLines && (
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
          update={update}
          busy={busy}
          editing={editing === line.id}
          onEdit={(open) => {
            start(update)
            setEditing(open ? line.id : null)
          }}
          onSaved={(saved) => {
            // Its form closes, if it is still the one open.
            setEditing((current) => (current === saved.id ? null : current))
            success(t('updated', { name: saved.item.name }))
          }}
          onOpenItem={() => openItem(line.item)}
          onRemove={() => {
            start(remove)
            remove.run(line, {
              onSuccess: () => success(t('removed', { name: line.item.name })),
              onError(error) {
                if (conflictCurrent(error))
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
      {hasLines && !consuming && (
        <Button
          label={t('consume')}
          disabled={busy}
          onPress={() => {
            start(consume)
            setConsuming(true)
          }}
        />
      )}
      {entries && consuming && (
        <ConsumePanel
          lines={entries}
          projectTitle={projectTitle}
          consume={consume}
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
