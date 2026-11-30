import type { ReactNode } from 'react'
import { Box, Button, Container, Stack } from '@mui/material'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Preferences } from '../components/Preferences'
import { designTokens } from '@promethee/design-tokens'

export function WorkshopLayout({
  children,
  accountActions,
}: {
  children: ReactNode
  accountActions: ReactNode
}) {
  const { t } = useTranslation(['curriculum', 'projects', 'skills', 'library'])
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 8 } }}>
      <Box
        sx={{
          display: { md: 'grid' },
          gridTemplateColumns: { md: 'minmax(11rem, 15rem) minmax(0, 1fr)' },
          gap: 6,
        }}
      >
        <Stack
          component="aside"
          spacing={3}
          sx={{
            p: 4,
            mb: { xs: 4, md: 0 },
            alignSelf: 'start',
            bgcolor: 'background.paper',
            border: 1,
            borderColor: 'divider',
            borderRadius: `${designTokens.radius.card}px`,
          }}
        >
          <Stack
            component="nav"
            aria-label={t('navigation')}
            direction={{ xs: 'row', md: 'column' }}
            sx={{ flexWrap: 'wrap' }}
            useFlexGap
            spacing={2}
          >
            {(
              [
                ['/', 'home'],
                ['/paths', 'catalog'],
                ['/history', 'history'],
                ['/skills', 'skills:title'],
                ['/projects', 'projects:title'],
                ['/library', 'library:title'],
              ] as const
            ).map(([to, label]) => (
              <Button
                key={to}
                component={NavLink}
                to={to}
                end={to === '/'}
                sx={{
                  justifyContent: 'flex-start',
                  minHeight: designTokens.touchSize,
                  '&.active': { bgcolor: 'action.selected' },
                }}
              >
                {t(label)}
              </Button>
            ))}
          </Stack>
          <Preferences compact />
          {accountActions}
        </Stack>
        <Box sx={{ minWidth: 0 }}>{children}</Box>
      </Box>
    </Container>
  )
}
