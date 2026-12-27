import { useTranslation } from 'react-i18next'
import { openPath, routeOfPath } from '../navigation'
import type { Navigate } from '../navigation'
import { Button } from './ui'

/**
 * A text button to a page of the site: its screen when the app has one
 * (`routeOfPath`), else the site in the browser, which its name then says
 * to TalkBack (« …, sur le site »).
 */
export function PathButton({
  path,
  label,
  server,
  navigate,
}: {
  path: string
  label: string
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation('mobile')
  return (
    <Button
      variant="text"
      label={label}
      accessibilityLabel={
        routeOfPath(path) ? undefined : t('openOnSite', { target: label })
      }
      onPress={() => openPath(path, { server, navigate })}
    />
  )
}
