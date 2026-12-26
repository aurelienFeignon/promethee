import { Box, Link, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { openscadVersion } from '@promethee/api-client'
import { PageHeading } from '../../components/PageHeading'
import { SurfacePanel } from '../../components/SurfacePanel'
import { raisedSx } from '../../theme'

/** Static help pages of the signed-in site, outside the navigation (T5). */
export const helpPaths = {
  emergency: '/help/emergency',
  aiAndData: '/help/ai-and-data',
  about: '/help/about',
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

/** Sources and licences of the software the 3D templates run (T7). */
const aboutSections = [
  {
    key: 'openscad',
    links: [
      {
        key: 'source',
        href: `https://github.com/openscad/openscad/tree/openscad-${openscadVersion}`,
      },
      {
        key: 'license',
        href: `https://github.com/openscad/openscad/blob/openscad-${openscadVersion}/COPYING`,
      },
    ],
  },
  {
    key: 'manifold',
    links: [
      { key: 'source', href: 'https://github.com/elalish/manifold' },
      {
        key: 'license',
        href: 'https://www.apache.org/licenses/LICENSE-2.0',
      },
    ],
  },
  {
    key: 'font',
    links: [
      {
        key: 'source',
        href: 'https://github.com/liberationfonts/liberation-fonts/releases/tag/2.1.5',
      },
      {
        key: 'license',
        href: 'https://github.com/liberationfonts/liberation-fonts/blob/2.1.5/LICENSE',
      },
    ],
  },
  { key: 'templates', links: [] },
] as const

/** « À propos »: what makes and checks the parts of the templates. */
export function AboutPage() {
  const { t } = useTranslation('library')
  return (
    <Stack component="main" spacing={4}>
      <PageHeading title={t('aboutTitle')} summary={t('aboutSummary')} />
      <SurfacePanel>
        <Stack spacing={4}>
          {aboutSections.map(({ key, links }) => (
            <Stack component="section" key={key} spacing={1}>
              <Typography component="h2" variant="h6">
                {t(`about_${key}_title`)}
              </Typography>
              <Typography>{t(`about_${key}_body`)}</Typography>
              {links.map((link) => (
                <Link key={link.key} href={link.href} rel="noreferrer">
                  {t(`about_${key}_${link.key}`)}
                </Link>
              ))}
            </Stack>
          ))}
        </Stack>
      </SurfacePanel>
    </Stack>
  )
}
