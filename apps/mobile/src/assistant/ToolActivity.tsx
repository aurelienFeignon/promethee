import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  circuitDisclaimer,
  circuitRefusalText,
  formatQuantity,
  toolCallMessage,
} from '@promethee/api-client'
import type { AgentMissing, LiveTools, ShownCall } from '@promethee/api-client'
import { Body, Button, MetaLabel, Message, Text } from '../components/ui'
import { useLanguage } from '../learning/queries'
import { routeOfPath } from '../navigation'
import type { Navigate } from '../navigation'
import { labelText, monoText, radius, space, usePalette } from '../theme'
import { openPage } from './Markdown'

/**
 * The tools an answer used, told discreetly (« A consulté l’inventaire »):
 * the name of the tool and its end, never its result.
 */
export function ToolCalls({ calls }: { calls: readonly ShownCall[] }) {
  const { t } = useTranslation('assistant')
  const palette = usePalette()
  if (!calls.length) return null
  const lines = calls.map((call) => {
    const { key, target } = toolCallMessage(call)
    return t(key, target ? { target: t(target) } : {})
  })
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
 * the app having no geometry (ADR 0004, amended 25/12/2026). The lesson a
 * child must do first (`LESSON_REQUIRED`) opens in the app, on the lesson
 * screen and its quiz.
 */
export function ToolNotices({
  live,
  server,
  navigate,
}: {
  live: LiveTools
  server: string
  navigate?: Navigate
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
  /** The lesson first: in the app when it has the screen. */
  const lessonFirst = (path: string, label: string) => {
    const route = navigate && routeOfPath(path)
    return route ? (
      <Button variant="text" label={label} onPress={() => navigate(route)} />
    ) : (
      onSite(path, label)
    )
  }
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
          {notice.lessonRequired
            ? lessonFirst(notice.path, t('library:printLessonOpen'))
            : onSite(notice.path, t('printSlipOpen'))}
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
          {notice.lessonRequired
            ? lessonFirst(notice.path, t('inventory:circuitLessonOpen'))
            : onSite(notice.path, t('circuitPageOpen'))}
        </View>
      ))}
    </>
  )
}
