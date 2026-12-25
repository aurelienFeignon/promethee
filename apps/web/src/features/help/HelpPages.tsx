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

/** Free numbers in France, the first one to call first. */
const emergencyNumbers = ['15', '112', '119', '3114'] as const

/** Whom to call now: the child's adult first, then the free numbers. */
export function EmergencyPage() {
  const { t } = useTranslation('assistant')
  return (
    <Stack component="main" spacing={4}>
      <PageHeading title={t('emergencyTitle')} summary={t('emergencyLead')} />
      <SurfacePanel>
        <Stack spacing={3}>
          <Typography>{t('emergencyHelp')}</Typography>
          <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
            {emergencyNumbers.map((number) => (
              <Box
                component="li"
                key={number}
                sx={{ ...raisedSx, listStyle: 'none', p: 3 }}
              >
                <Link
                  href={`tel:${number}`}
                  aria-label={t('callLabel', {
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
