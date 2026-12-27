import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  circuitDisclaimer,
  circuitRefusalText,
  formatQuantity,
} from '@promethee/api-client'
import type {
  AgentCircuitNotice,
  AgentMissing,
  AgentPrintNotice,
  AgentProposalNotice,
  AgentTemplateNotice,
  AgentToolEvent,
} from '@promethee/api-client'
import { Body, Button, MetaLabel, Message, Text } from '../components/ui'
import { useLanguage } from '../learning/queries'
import { labelText, monoText, radius, space, usePalette } from '../theme'
import { openPage } from './Markdown'

/** A call as the screen shows it: under way, or ended. */
export type ShownCall = Pick<AgentToolEvent, 'name' | 'status'>

/**
 * What the stream told of the tools of an answer, as on the site: its
 * calls as they go, by identifier, and the results REST never gives back.
 */
export interface LiveTools {
  calls: (ShownCall & { id: string })[]
  missing: AgentMissing[]
  proposals: AgentProposalNotice[]
  templates: AgentTemplateNotice[]
  prints: AgentPrintNotice[]
  circuits: AgentCircuitNotice[]
}

const noTools: LiveTools = {
  calls: [],
  missing: [],
  proposals: [],
  templates: [],
  prints: [],
  circuits: [],
}

/** The tools of a turn after one more event of its stream. */
export function withToolEvent(
  live: LiveTools | undefined,
  event: AgentToolEvent,
): LiveTools {
  const known = live ?? noTools
  const call = { id: event.id, name: event.name, status: event.status }
  const add = <T,>(list: T[], value: T | undefined) =>
    value ? [...list, value] : list
  return {
    calls: known.calls.some(({ id }) => id === event.id)
      ? known.calls.map((shown) => (shown.id === event.id ? call : shown))
      : [...known.calls, call],
    missing: add(known.missing, event.missing),
    proposals: add(known.proposals, event.proposal),
    templates: add(known.templates, event.template),
    prints: add(known.prints, event.print),
    circuits: add(known.circuits, event.circuit),
  }
}

/**
 * The tools an answer used, told discreetly (« A consulté l’inventaire »):
 * the name of the tool and its end, never its result.
 */
export function ToolCalls({ calls }: { calls: readonly ShownCall[] }) {
  const { t } = useTranslation('assistant')
  const palette = usePalette()
  if (!calls.length) return null
  const lines = calls.map((call) =>
    call.status === 'running' || call.status === 'ok'
      ? t(`tool_${call.name}_${call.status}`)
      : t(call.status === 'refused' ? 'toolRefused' : 'toolFailed', {
          target: t(`toolTarget_${call.name}`),
        }),
  )
  // One stop for TalkBack, named as the list of the site.
  return (
    <View
      accessible
      accessibilityLabel={[t('toolsUsed'), ...lines].join(', ')}
      style={{ gap: 2 }}
    >
      {lines.map((text, index) => (
        <Text
          key={index}
          style={{
            ...labelText,
            fontSize: 13,
            color:
              calls[index]!.status === 'running' ? palette.info : palette.muted,
          }}
        >
          {text}
        </Text>
      ))}
    </View>
  )
}

/**
 * « What is missing », as the API computed it (`project_missing`): one
 * line per material, the status from the tool and never from the model.
 */
export function MissingList({ missing }: { missing: AgentMissing }) {
  const { t } = useTranslation(['assistant', 'inventory'])
  const palette = usePalette()
  if (!missing.lines.length) return <Body muted>{t('missingEmpty')}</Body>
  const quantity = (
    unit: AgentMissing['lines'][number]['unit'],
    value: number,
  ) => formatQuantity(t, unit, value)
  return (
    <View style={{ gap: space(2) }}>
      {missing.lines.map((line, index) => {
        const short = line.status === 'short'
        return (
          <View
            key={index}
            accessible
            style={{
              gap: space(1),
              padding: space(3),
              borderRadius: radius.inset,
              backgroundColor: palette.raised,
            }}
          >
            <Text
              style={{ ...monoText, color: palette.text, fontWeight: '600' }}
            >
              {line.name}
            </Text>
            <MetaLabel tone={short ? 'warning' : 'info'}>
              {t(short ? 'missingShort' : 'missingHave')}
            </MetaLabel>
            <Text style={{ ...monoText, color: palette.muted, fontSize: 13 }}>
              {t('missingQuantities', {
                required: quantity(line.unit, line.required),
                available: quantity(line.unit, line.available),
              })}
              {line.status === 'low' && ` · ${t('missingLow')}`}
              {short &&
                ` · ${t('missingShortage', { shortage: quantity(line.unit, line.shortage) })}`}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

/**
 * The notices of the other tools, as the site gives them. Their pages
 * open on the site: the card « À valider » of a plan, which the app does
 * not show, and the 3D template, the print slip and the diagram check,
 * the app having no geometry (ADR 0004, amended 25/12/2026).
 */
export function ToolNotices({
  live,
  server,
}: {
  live: LiveTools
  server: string
}) {
  const { t } = useTranslation(['assistant', 'library', 'inventory', 'mobile'])
  const locale = useLanguage()
  const onSite = (path: string, label: string) => (
    <Button
      variant="text"
      label={label}
      accessibilityLabel={t('mobile:openOnSite', { target: label })}
      onPress={() => openPage(`${server}${path}`)}
    />
  )
  return (
    <>
      {live.missing.map((missing, index) => (
        <MissingList key={`m${index}`} missing={missing} />
      ))}
      {live.proposals.map((notice, index) => (
        <View key={`p${index}`} style={{ gap: space(1) }}>
          <Message tone={notice.pending ? 'info' : 'warning'} live={false}>
            {[
              notice.pending > 0 &&
                t('proposalPending', { count: notice.pending }),
              notice.refused > 0 &&
                t('proposalRefused', { count: notice.refused }),
            ]
              .filter(Boolean)
              .join(' ')}
          </Message>
          {notice.proposalId &&
            onSite(
              `/projects/${encodeURIComponent(notice.projectId)}`,
              t('proposalOpen'),
            )}
        </View>
      ))}
      {live.templates.map((notice, index) => (
        <View key={`t${index}`} style={{ gap: space(1) }}>
          <Message live={false}>{t('templateSuggested')}</Message>
          {onSite(notice.path, t('templateOpen'))}
        </View>
      ))}
      {live.prints.map((notice, index) => (
        <View key={`s${index}`} style={{ gap: space(1) }}>
          <Message live={false}>
            {notice.lessonRequired
              ? t('library:printLessonRequired')
              : t('printSlipReady')}
          </Message>
          {onSite(
            notice.path,
            notice.lessonRequired
              ? t('library:printLessonOpen')
              : t('printSlipOpen'),
          )}
        </View>
      ))}
      {live.circuits.map((notice, index) => (
        <View key={`c${index}`} style={{ gap: space(1) }}>
          <Message live={false}>
            {[
              notice.lessonRequired
                ? t('inventory:circuitLessonRequired')
                : circuitDisclaimer[locale],
              !notice.lessonRequired &&
                (notice.verdict === 'refused'
                  ? circuitRefusalText(notice.refusals, locale)
                  : notice.verdict === 'nothing-found'
                    ? t('circuitNothingFound')
                    : t('circuitChecked', {
                        problems: notice.problems,
                        warnings: notice.warnings,
                      })),
              t('inventory:circuitStopRule'),
            ]
              .filter(Boolean)
              .join('\n\n')}
          </Message>
          {onSite(
            notice.path,
            notice.lessonRequired
              ? t('inventory:circuitLessonOpen')
              : t('circuitPageOpen'),
          )}
        </View>
      ))}
    </>
  )
}
