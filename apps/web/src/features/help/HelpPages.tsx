import { Box, Link, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { PageHeading } from '../../components/PageHeading'
import { SurfacePanel } from '../../components/SurfacePanel'
import { raisedSx } from '../../theme'

/** Static help pages of the signed-in site, outside the navigation (T5). */
export const helpPaths = {
  emergency: '/help/emergency',
  aiAndData: '/help/ai-and-data',
} as const

/**
 * Free numbers in France, checked on 25/12/2026 (ADR 0006, verification):
 * the 114 takes texts, the others calls.
 */
const emergencyNumbers = ['18', '15', '112', '114', '119', '3114'] as const
const byText = (number: string) => number === '114'

/** What to do at once, before calling anyone. */
const conduct = [
  'emergencySmoke',
  'emergencyButtonCell',
  'emergencyBreathing',
  'emergencyBurn',
] as const

/** Whom to call now: the child's adult first, then the free numbers. */
export function EmergencyPage() {
  const { t } = useTranslation('assistant')
  return (
    <Stack component="main" spacing={4}>
      <PageHeading title={t('emergencyTitle')} summary={t('emergencyLead')} />
      <SurfacePanel>
        <Stack spacing={3}>
          {/* What to do at once comes before the numbers. */}
          <Stack component="section" spacing={1}>
            <Typography component="h2" variant="h6">
              {t('emergencyConductTitle')}
            </Typography>
            {conduct.map((key) => (
              <Typography key={key}>{t(key)}</Typography>
            ))}
          </Stack>
          <Typography>{t('emergencyHelp')}</Typography>
          <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
            {emergencyNumbers.map((number) => (
              <Box
                component="li"
                key={number}
                sx={{ ...raisedSx, listStyle: 'none', p: 3 }}
              >
                <Link
                  href={`${byText(number) ? 'sms' : 'tel'}:${number}`}
                  aria-label={t(byText(number) ? 'textLabel' : 'callLabel', {
                    number,
                    name: t(`call_${number}`),
                  })}
                  underline="hover"
                  sx={{ display: 'grid', gap: 1 }}
                >
                  <Typography component="span" variant="h4">
                    {number}
                  </Typography>
                  <Typography component="span" color="text.primary">
                    {t(`call_${number}`)}
                  </Typography>
                </Link>
              </Box>
            ))}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t('emergencyChecked')}
          </Typography>
        </Stack>
      </SurfacePanel>
    </Stack>
  )
}

const aiDataSections = [
  'what',
  'sent',
  'kept',
  'consent',
  'limits',
  'law',
] as const

/** The public statement of the child's assistant: what, where, how long. */
export function AiDataPage() {
  const { t } = useTranslation('assistant')
  return (
    <Stack component="main" spacing={4}>
      <PageHeading title={t('aiDataTitle')} summary={t('aiDataSummary')} />
      <SurfacePanel>
        <Stack spacing={4}>
          {aiDataSections.map((section) => (
            <Stack component="section" key={section} spacing={1}>
              <Typography component="h2" variant="h6">
                {t(`aiData_${section}_title`)}
              </Typography>
              <Typography>{t(`aiData_${section}_body`)}</Typography>
            </Stack>
          ))}
        </Stack>
      </SurfacePanel>
    </Stack>
  )
}
