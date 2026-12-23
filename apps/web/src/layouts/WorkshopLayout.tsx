import { useLayoutEffect, useState, type ReactNode } from 'react'
import {
  Avatar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import { NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Preferences } from '../components/Preferences'
import { WorkshopBrand } from '../components/WorkshopBrand'
import { WorkshopIcon } from '../components/WorkshopIcon'
import { designTokens } from '@promethee/design-tokens'

// Five destinations: the bottom bar of small screens holds no more.
const sections = [
  ['/', 'navigation:home', 'home'],
  ['/paths', 'navigation:paths', 'paths'],
  ['/projects', 'navigation:projects', 'projects'],
  ['/library', 'navigation:library', 'library'],
  ['/progress', 'navigation:progress', 'skills'],
] as const

export function WorkshopLayout({
  children,
  accountActions,
  profileActions,
  photoSrc,
  displayName,
  role,
}: {
  children: ReactNode
  accountActions: ReactNode
  profileActions: ReactNode
  photoSrc?: string
  displayName: string
  role: string
}) {
  const { t } = useTranslation(['curriculum', 'navigation', 'common', 'auth'])
  const avatar = (
    <Avatar src={photoSrc} alt="">
      {Array.from(displayName)[0]?.toUpperCase()}
    </Avatar>
  )
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  // The lesson player keeps the bottom of small screens for its own actions.
  const focused = pathname.endsWith('/play')
  const current = sections.find(([url]) =>
    url === '/'
      ? pathname === '/'
      : pathname === url || pathname.startsWith(url + '/'),
  )
  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: { lg: 'grid' },
        gridTemplateColumns: {
          lg: `${designTokens.workshop.sidebar}px minmax(0, 1fr)`,
        },
      }}
    >
      <Stack
        component="aside"
        sx={{
          display: { xs: 'none', lg: 'flex' },
          height: '100dvh',
          position: 'sticky',
          top: 0,
          borderRight: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          p: 5,
        }}
        spacing={6}
      >
        <WorkshopBrand />
        <Stack component="nav" aria-label={t('navigation')} spacing={2}>
          {sections.map(([to, label, icon]) => (
            <Button
              key={to}
              component={NavLink}
              to={to}
              end={to === '/'}
              startIcon={<WorkshopIcon icon={icon} />}
              sx={{
                justifyContent: 'flex-start',
                color: 'text.secondary',
                minHeight: designTokens.touchSize,
                px: 3,
                '&.active': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                },
              }}
            >
              {t(label)}
            </Button>
          ))}
        </Stack>
      </Stack>
      <Box sx={{ minWidth: 0 }}>
        <Stack
          component="header"
          direction="row"
          spacing={3}
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: designTokens.workshop.header,
            px: { xs: 4, lg: 8 },
            position: 'sticky',
            top: 0,
            zIndex: (theme) => theme.zIndex.appBar,
            bgcolor: 'background.paper',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box
            sx={{ display: { xs: 'block', lg: 'none' }, overflow: 'hidden' }}
          >
            <WorkshopBrand showTagline={false} />
          </Box>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ display: { xs: 'none', lg: 'block' } }}
          >
            {t('common:brand')} /{' '}
            {current ? t(current[1]) : t('common:workshop')}
          </Typography>
          <Button
            aria-label={t('navigation:account')}
            onClick={() => setOpen(true)}
            color="inherit"
            sx={{
              minHeight: designTokens.touchSize,
              minWidth: 0,
              px: 2,
              '& .MuiAvatar-root': { width: 32, height: 32 },
            }}
            startIcon={avatar}
          >
            <Box
              sx={{
                maxWidth: { xs: 100, sm: 220 },
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
              }}
            >
              {displayName}
            </Box>
          </Button>
        </Stack>
        <Box
          sx={{
            px: { xs: 4, sm: 6, lg: 8 },
            pt: { xs: 4, lg: 7 },
            pb: focused ? 2 : { xs: 24, lg: 8 },
            maxWidth: 1440,
            mx: 'auto',
          }}
        >
          {children}
        </Box>
      </Box>
      {!focused && (
        <Box
          component="nav"
          aria-label={t('navigation')}
          sx={{
            display: { xs: 'grid', lg: 'none' },
            gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))`,
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: (theme) => theme.zIndex.appBar,
            bgcolor: 'background.paper',
            borderTop: 1,
            borderColor: 'divider',
            pb: 'env(safe-area-inset-bottom)',
          }}
        >
          {sections.map(([to, label, icon]) => (
            <Button
              key={to}
              component={NavLink}
              to={to}
              end={to === '/'}
              sx={{
                p: '8px 2px',
                gap: 1,
                flexDirection: 'column',
                minWidth: 0,
                minHeight: 64,
                borderRadius: 0,
                lineHeight: 1.2,
                fontSize: '0.6875rem',
                fontWeight: 500,
                whiteSpace: 'nowrap',
                color: 'text.secondary',
                // The bar sits above the content: a top line marks the
                // current section besides its colour and weight.
                '&::before': {
                  content: '""',
                  position: 'absolute',
                  top: 0,
                  width: 32,
                  height: 3,
                  borderRadius: '0 0 3px 3px',
                },
                '&.active': {
                  color: 'primary.main',
                  fontWeight: 700,
                  '&::before': { bgcolor: 'primary.main' },
                },
              }}
            >
              <WorkshopIcon icon={icon} />
              {t(label)}
            </Button>
          ))}
        </Box>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{t('navigation:account')}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={4}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              {avatar}
              <Box>
                <Typography variant="h6">{displayName}</Typography>
                <Typography color="text.secondary">
                  {t(`auth:${role}`)}
                </Typography>
              </Box>
            </Stack>
            {profileActions}
            <Preferences compact />
            {accountActions}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{t('common:close')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
