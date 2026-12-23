import { Alert } from '@mui/material'
import { useTranslation } from 'react-i18next'

/** Says that the content shown is the French version. */
export function FallbackNotice({ visible }: { visible: boolean }) {
  const { t } = useTranslation('curriculum')
  return visible && <Alert severity="info">{t('frenchFallback')}</Alert>
}
