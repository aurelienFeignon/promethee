import { Alert, Link, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import {
  circuitLessonPaths,
  circuitRefusalText,
  circuitSimulators,
} from '@promethee/api-client'
import type { CircuitRefusal as RefusalCode } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'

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
 * What to do if a part heats, smells, smokes or a cell leaks: the rule of
 * the lessons, always in sight next to the check (design.md).
 */
export function CircuitStopRule() {
  const { t } = useTranslation('inventory')
  return (
    <Typography sx={{ fontWeight: 600 }}>{t('circuitStopRule')}</Typography>
  )
}

/** The lessons first: the missing one linked, the check not run. */
export function CircuitLessonAlert({ path }: { path: string | undefined }) {
  const { t } = useTranslation('inventory')
  return (
    <Alert severity="info" role="status">
      <Stack spacing={1}>
        <span>{t('circuitLessonRequired')}</span>
        <Link
          component={RouterLink}
          to={
            circuitLessonPaths.find((known) => known === path) ??
            circuitLessonPaths[0]!
          }
        >
          {t('circuitLessonOpen')}
        </Link>
      </Stack>
    </Alert>
  )
}

/**
 * The fixed answer to a refused diagram, the lesson of the LED in 5 V,
 * and, for several sources, which ones when they are known.
 */
export function CircuitRefusal({
  codes,
  sources = [],
}: {
  codes: readonly RefusalCode[]
  sources?: readonly string[]
}) {
  const { t, i18n } = useTranslation('inventory')
  const locale = resolveLocale(i18n.resolvedLanguage)
  return (
    <Stack spacing={1}>
      <span>{circuitRefusalText(codes, locale)}</span>
      {codes.includes('several-sources') && sources.length > 0 && (
        <span>
          {t('circuitIssue_two-sources', { parts: sources.join(', ') })}
        </span>
      )}
      <Link component={RouterLink} to={circuitLessonPaths[0]!}>
        {t('circuitLessonLink')}
      </Link>
    </Stack>
  )
}
