import { Button, Stack } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Profile } from '@promethee/api-client'

export const accountPaths = {
  family: '/account/family',
  approvals: '/account/approvals',
  transparency: '/account/transparency',
} as const

/** Account settings pages, outside the five destinations of the nav. */
export function AccountLinks({ profile }: { profile: Profile }) {
  const { t } = useTranslation('accounts')
  const links =
    profile.role === 'CHILD'
      ? [{ to: accountPaths.transparency, label: 'transparencyLink' }]
      : [
          { to: accountPaths.family, label: 'familyLink' },
          ...(profile.operator
            ? [{ to: accountPaths.approvals, label: 'approvalsLink' }]
            : []),
        ]
  return (
    <Stack spacing={1}>
      {links.map(({ to, label }) => (
        <Button key={to} component={Link} to={to} variant="outlined">
          {t(label)}
        </Button>
      ))}
    </Stack>
  )
}
