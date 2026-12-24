import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { coverable, InsufficientStockError } from '@promethee/api-client'
import type { MaterialShortage, ProjectMaterial } from '@promethee/api-client'
import {
  Body,
  Button,
  Choice,
  Message,
  Panel,
  SectionTitle,
  WriteError,
} from '../components/ui'
import { conflictCurrent } from '../api'
import { useQuantity } from '../inventory/format'
import { space } from '../theme'
import type { ProjectMaterialsState } from './queries'

/**
 * Uses the planned quantity of the ticked lines, all or nothing, as
 * `ConsumeDialog` of the site. The lines are those of the cached bill:
 * after a 409 they show the bill returned, and only the ticked lines still
 * covered are sent again. The lines covered when the panel opens start
 * ticked. A line refused for lack of stock stays out, with the detail the
 * API returned, and stays unticked once covered again.
 */
export function ConsumePanel({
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
  // Lines refused for lack of stock, with the detail of the API, until a
  // 409 brings the current bill.
  const [blocked, setBlocked] = useState<ReadonlyMap<string, MaterialShortage>>(
    new Map(),
  )
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () => new Set(coverable(lines).map(({ id }) => id)),
  )
  const chosen = coverable(lines, blocked).filter(({ id }) => ticked.has(id))
  const refused = [...blocked.values()]
  const toggle = (id: string) =>
    setTicked((previous) => {
      const next = new Set(previous)
      if (!next.delete(id)) next.add(id)
      return next
    })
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
          if (conflictCurrent(error)) setBlocked(new Map())
          if (!(error instanceof InsufficientStockError)) return
          const missing = new Map(
            error.shortages.map((shortage) => [shortage.materialId, shortage]),
          )
          setBlocked((previous) => new Map([...previous, ...missing]))
          setTicked(
            (previous) =>
              new Set([...previous].filter((id) => !missing.has(id))),
          )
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
      {conflictCurrent(consume.error) && (
        <Message tone="warning">{t('consumeConflict')}</Message>
      )}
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
          return (
            <Choice
              key={line.id}
              role="checkbox"
              badge=""
              checked={available && ticked.has(line.id)}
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
              onPress={() => toggle(line.id)}
            />
          )
        })}
      </View>
      <View accessible accessibilityLiveRegion="polite">
        <Body>{t('consumeSummary', { count: chosen.length })}</Body>
      </View>
      <WriteError error={consume.error} ignore={[InsufficientStockError]} />
      <Button
        label={t(consume.busy ? 'consuming' : 'confirmConsume')}
        disabled={chosen.length === 0 || consume.busy}
        onPress={confirm}
      />
      <Button variant="text" label={t('common:cancel')} onPress={onClose} />
    </Panel>
  )
}
