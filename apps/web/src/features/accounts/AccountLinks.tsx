import { Button, Stack } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { accountPages, credentialsPath } from '@promethee/api-client'
import type { AccountPage, Profile } from '@promethee/api-client'

export const accountPaths: Record<AccountPage, string> = {
  family: '/account/family',
  approvals: '/account/approvals',
  transparency: '/account/transparency',
}

/** Account settings pages, outside the five destinations of the nav. */
export function AccountLinks({ profile }: { profile: Profile }) {
  const { t } = useTranslation('accounts')
  return (
    <Stack spacing={1}>
      {accountPages(profile).map((page) => (
        <Button
          key={page}
          component={Link}
          to={accountPaths[page]}
          variant="outlined"
        >
          {t(`${page}Link`)}
        </Button>
      ))}
      {profile.role === 'PARENT' && (
        <Button component={Link} to={credentialsPath} variant="outlined">
          {t('assistantKeysLink')}
        </Button>
      )}
    </Stack>
  )
}
