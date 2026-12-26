import { Alert, Box, Chip, Link, Stack, Typography } from '@mui/material'
import BlockOutlined from '@mui/icons-material/BlockOutlined'
import ManageSearchOutlined from '@mui/icons-material/ManageSearchOutlined'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { formatQuantity } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import {
  circuitDisclaimer,
  circuitLessonPaths,
  circuitRefusalText,
  circuitSimulators,
} from '@promethee/api-client'
import type {
  AgentCircuitNotice,
  AgentMissing,
  AgentPrintNotice,
  AgentProposalNotice,
  AgentTemplateNotice,
  AgentToolEvent,
} from '@promethee/api-client'
import { monoFontFamily, raisedSx } from '../../theme'

/** A call as the panel shows it: under way, or ended. */
export type ShownCall = Pick<AgentToolEvent, 'name' | 'status'>

const monoSx = {
  fontFamily: monoFontFamily,
  fontSize: '0.75rem',
  letterSpacing: '0.02em',
} as const

/**
 * The tools an answer used, told discreetly (« A consulté l’inventaire »):
 * the name of the tool and its end, never its result.
 */
export function ToolCalls({ calls }: { calls: readonly ShownCall[] }) {
  const { t } = useTranslation('assistant')
  if (!calls.length) return null
  return (
    <Stack
      component="ul"
      aria-label={t('toolsUsed')}
      spacing={0.5}
      sx={{ m: 0, p: 0, listStyle: 'none' }}
    >
      {calls.map((call, index) => {
        const target = t(`toolTarget_${call.name}`)
        const text =
          call.status === 'running' || call.status === 'ok'
            ? t(`tool_${call.name}_${call.status}`)
            : t(call.status === 'refused' ? 'toolRefused' : 'toolFailed', {
                target,
              })
        const Icon =
          call.status === 'refused' ? BlockOutlined : ManageSearchOutlined
        return (
          <Stack
            key={index}
            component="li"
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center' }}
          >
            <Icon
              fontSize="inherit"
              color={call.status === 'running' ? 'info' : 'disabled'}
              aria-hidden
            />
            <Typography
              component="span"
              sx={monoSx}
              color={call.status === 'running' ? 'info.main' : 'text.secondary'}
            >
              {text}
            </Typography>
          </Stack>
        )
      })}
    </Stack>
  )
}

/**
 * « What is missing », as the API computed it (`project_missing`): one
 * line per material, with the chip « déjà dans ton inventaire » or « il
 * te manque » of the Stitch screen. The statuses come from the tool's
 * structured result, never from the text of the model.
 */
export function MissingList({ missing }: { missing: AgentMissing }) {
  const { t } = useTranslation(['assistant', 'inventory'])
  const quantity = (
    unit: AgentMissing['lines'][number]['unit'],
    value: number,
  ) => formatQuantity(t, unit, value)
  if (!missing.lines.length)
    return (
      <Typography variant="body2" color="text.secondary">
        {t('missingEmpty')}
      </Typography>
    )
  return (
    <Stack
      component="ul"
      aria-label={t('missingTitle')}
      spacing={2}
      sx={{ m: 0, p: 0, listStyle: 'none' }}
    >
      {missing.lines.map((line, index) => {
        const short = line.status === 'short'
        return (
          <Stack
            key={index}
            component="li"
            spacing={1}
            sx={{ ...raisedSx, px: 3, py: 2, borderRadius: 2 }}
          >
            <Stack
              direction="row"
              spacing={2}
              useFlexGap
              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
              <Typography
                component="span"
                sx={{
                  fontFamily: monoFontFamily,
                  fontWeight: 600,
                  flexGrow: 1,
                }}
              >
                {line.name}
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                color={short ? 'warning' : 'info'}
                label={t(short ? 'missingShort' : 'missingHave')}
                sx={{ fontFamily: monoFontFamily, borderRadius: 1 }}
              />
            </Stack>
            <Box component="span" sx={{ ...monoSx, color: 'text.secondary' }}>
              {t('missingQuantities', {
                required: quantity(line.unit, line.required),
                available: quantity(line.unit, line.available),
              })}
              {line.status === 'low' && ` · ${t('missingLow')}`}
              {short &&
                ` · ${t('missingShortage', { shortage: quantity(line.unit, line.shortage) })}`}
            </Box>
          </Stack>
        )
      })}
    </Stack>
  )
}

/**
 * What `plan_propose` left (ADR 0006, T6): the steps waiting in the card
 * « À valider » of the project, and those the workshop refused. Nothing
 * exists before a click there.
 */
export function ProposalNotice({ notice }: { notice: AgentProposalNotice }) {
  const { t } = useTranslation('assistant')
  return (
    <Alert severity={notice.pending ? 'info' : 'warning'} role="status">
      <Stack spacing={1}>
        {notice.pending > 0 && (
          <span>{t('proposalPending', { count: notice.pending })}</span>
        )}
        {notice.refused > 0 && (
          <span>{t('proposalRefused', { count: notice.refused })}</span>
        )}
        {notice.proposalId && (
          <Link
            component={RouterLink}
            to={`/projects/${encodeURIComponent(notice.projectId)}`}
          >
            {t('proposalOpen')}
          </Link>
        )}
      </Stack>
    </Alert>
  )
}

/**
 * What `stl_template_suggest` left (ADR 0006, T7): a link to the form of
 * the template, filled with the suggested values, which the child checks
 * before any render.
 */
export function TemplateNotice({ notice }: { notice: AgentTemplateNotice }) {
  const { t } = useTranslation('assistant')
  return (
    <Alert severity="info" role="status">
      <Stack spacing={1}>
        <span>{t('templateSuggested')}</span>
        <Link component={RouterLink} to={notice.path}>
          {t('templateOpen')}
        </Link>
      </Stack>
    </Alert>
  )
}

/**
 * What `slip_prepare` left (ADR 0006, T8): a link to the slip of a
 * file, or to the first lesson missing. Nothing reached the printer.
 */
export function PrintNotice({ notice }: { notice: AgentPrintNotice }) {
  const { t } = useTranslation(['assistant', 'library'])
  return (
    <Alert severity="info" role="status">
      <Stack spacing={1}>
        <span>
          {notice.lessonRequired
            ? t('library:printLessonRequired')
            : t('printSlipReady')}
        </span>
        <Link component={RouterLink} to={notice.path}>
          {notice.lessonRequired
            ? t('library:printLessonOpen')
            : t('printSlipOpen')}
        </Link>
      </Stack>
    </Alert>
  )
}

/** The links to the simulators, on their official sites (D7A). */
export function SimulatorLinks() {
  const { t } = useTranslation('inventory')
  return (
    <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap' }}>
      {(['circuitjs', 'makecode'] as const).map((name) => (
        <Link
          key={name}
          href={circuitSimulators[name]}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t(
            name === 'circuitjs'
              ? 'circuitOpenCircuitjs'
              : 'circuitOpenMakecode',
          )}{' '}
          {t('circuitNewTab')}
        </Link>
      ))}
    </Stack>
  )
}

/**
 * What `circuit_check` found (ADR 0006, T9): always the words « the tool
 * checked the diagram, not your build », the fixed answer to a refused
 * diagram, or the counts and the page; the lesson first for a child who
 * has not done it.
 */
export function CircuitNotice({ notice }: { notice: AgentCircuitNotice }) {
  const { t, i18n } = useTranslation(['assistant', 'inventory'])
  const locale = resolveLocale(i18n.resolvedLanguage)
  if (notice.lessonRequired)
    return (
      <Alert severity="info" role="status">
        <Stack spacing={1}>
          <span>{t('inventory:circuitLessonRequired')}</span>
          <Link component={RouterLink} to={notice.path}>
            {t('inventory:circuitLessonLink')}
          </Link>
        </Stack>
      </Alert>
    )
  return (
    <Alert severity="info" role="status">
      <Stack spacing={1}>
        <strong>{circuitDisclaimer[locale]}</strong>
        <span>
          {notice.verdict === 'refused'
            ? circuitRefusalText(notice.refusals, locale)
            : notice.verdict === 'nothing-found'
              ? t('circuitNothingFound')
              : t('circuitChecked', {
                  problems: notice.problems,
                  warnings: notice.warnings,
                })}
        </span>
        {notice.verdict === 'refused' && (
          <Link component={RouterLink} to={circuitLessonPaths[0]!}>
            {t('inventory:circuitLessonLink')}
          </Link>
        )}
        <Link component={RouterLink} to={notice.path}>
          {t('circuitPageOpen')}
        </Link>
        {notice.verdict !== 'refused' && <SimulatorLinks />}
      </Stack>
    </Alert>
  )
}
