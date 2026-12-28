import { useLayoutEffect, useState, type ReactNode } from 'react'
import {
  Avatar,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Preferences } from '../components/Preferences'
import { WorkshopBrand } from '../components/WorkshopBrand'
import { WorkshopIcon } from '../components/WorkshopIcon'
import type { WorkshopIconName } from '../components/WorkshopIcon'
import { designTokens } from '@promethee/design-tokens'
import { bodyFontFamily, glow, monoFontFamily, surfaceEdgeSx } from '../theme'

/**
 * Floating bars of the Stitch screens: translucent and blurred, opaque when
 * the person asks for less transparency or the browser cannot blur.
 */
function floatingBarSx(edge: 'Top' | 'Bottom') {
  return {
    border: '0 solid transparent',
    [`border${edge}Width`]: 1,
    bgcolor:
      'color-mix(in srgb, var(--mui-palette-background-paper) 86%, transparent)',
    backdropFilter: 'blur(12px)',
    '@supports not (backdrop-filter: blur(1px))': {
      bgcolor: 'background.paper',
    },
    '@media (prefers-reduced-transparency: reduce)': {
      bgcolor: 'background.paper',
      backdropFilter: 'none',
    },
    '@media (forced-colors: active)': { borderColor: 'CanvasText' },
  } as const
}

const ellipsisSx = {
  display: 'block',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  lineHeight: 1.3,
} as const

// Five destinations: the bottom bar of small screens holds no more. The
// workshop inventory belongs to the projects, which lead to it.
const sections: {
  to: string
  label: string
  icon: WorkshopIconName
  /** Other addresses that belong to the destination. */
  prefixes?: string[]
}[] = [
  { to: '/', label: 'navigation:home', icon: 'home' },
  { to: '/paths', label: 'navigation:paths', icon: 'paths' },
  {
    to: '/projects',
    label: 'navigation:projects',
    icon: 'projects',
    prefixes: ['/workshop'],
  },
  { to: '/library', label: 'navigation:library', icon: 'library' },
  { to: '/progress', label: 'navigation:progress', icon: 'skills' },
]

const within = (pathname: string, url: string) =>
  pathname === url || pathname.startsWith(url + '/')

export function WorkshopLayout({
  children,
  accountActions,
  profileActions,
  photoSrc,
  displayName,
  role,
  headerAction,
}: {
  children: ReactNode
  /**
   * Action of the header bar, beside the account: the assistant's, given
   * the destination it is opened from (ADR 0006).
   */
  headerAction?: (context: string) => ReactNode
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
  const current = sections.find(({ to, prefixes = [] }) =>
    to === '/'
      ? pathname === '/'
      : [to, ...prefixes].some((prefix) => within(pathname, prefix)),
  )
  /** What the header action is about: the destination shown. */
  const context = current ? t(current.label) : t('common:workshop')
  const link = (section: (typeof sections)[number]) => ({
    component: Link,
    to: section.to,
    'aria-current': section === current ? ('page' as const) : undefined,
  })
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
          zIndex: 1,
          ...surfaceEdgeSx,
          borderWidth: '0 1px 0 0',
          bgcolor: 'background.paper',
          boxShadow: '4px 0 24px -12px rgba(0, 0, 0, 0.45)',
          p: 5,
        }}
        spacing={6}
      >
        <WorkshopBrand />
        <Stack component="nav" aria-label={t('navigation')} spacing={2}>
          {sections.map((section) => (
            <Button
              key={section.to}
              {...link(section)}
              startIcon={<WorkshopIcon icon={section.icon} />}
              sx={{
                justifyContent: 'flex-start',
                color: 'text.secondary',
                px: 3,
                '&:hover': { bgcolor: 'background.raised' },
                // Stitch: the current section glows like a lit button.
                '&[aria-current="page"]': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  boxShadow: `0 0 15px -3px ${glow(40)}`,
                },
              }}
            >
              {t(section.label)}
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
            ...floatingBarSx('Bottom'),
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)',
          }}
        >
          <Box
            sx={{
              display: { xs: 'block', lg: 'none' },
              overflow: 'hidden',
              minWidth: 0,
            }}
          >
            <WorkshopBrand showTagline={false} compact />
          </Box>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ display: { xs: 'none', lg: 'block' } }}
          >
            {t('common:brand')} /{' '}
            {current ? t(current.label) : t('common:workshop')}
          </Typography>
          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', minWidth: 0, flexShrink: 0 }}
          >
            {headerAction?.(context)}
            <ButtonBase
              aria-label={t('navigation:account')}
              onClick={() => setOpen(true)}
              sx={{
                ...surfaceEdgeSx,
                gap: 2,
                minHeight: designTokens.touchSize,
                minWidth: 0,
                // The brand gives way first: the role stays readable.
                flexShrink: 0,
                pl: 1,
                pr: 4,
                borderRadius: `${designTokens.radius.pill}px`,
                bgcolor: 'background.raised',
                fontFamily: bodyFontFamily,
                fontSize: '0.875rem',
                color: 'text.primary',
                textAlign: 'left',
                boxShadow: `0 0 12px -2px ${glow(20)}`,
                '&:hover': { bgcolor: 'action.hover' },
                '&.Mui-focusVisible': {
                  outline: '2px solid currentColor',
                  outlineOffset: 3,
                },
                '& .MuiAvatar-root': {
                  width: 36,
                  height: 36,
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  fontWeight: 700,
                },
              }}
            >
              {avatar}
              <Stack sx={{ minWidth: 0, maxWidth: { xs: 120, sm: 220 } }}>
                <Box component="span" sx={ellipsisSx}>
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    {displayName}
                  </Box>
                </Box>
                <Box
                  component="span"
                  sx={{
                    ...ellipsisSx,
                    color: 'secondary.main',
                    fontFamily: monoFontFamily,
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    letterSpacing: '0.02em',
                    textTransform: 'uppercase',
                  }}
                >
                  {t(`auth:${role}`)}
                </Box>
              </Stack>
            </ButtonBase>
          </Stack>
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
            ...floatingBarSx('Top'),
            boxShadow: '0 -4px 24px rgba(0, 0, 0, 0.3)',
            pb: 'env(safe-area-inset-bottom)',
          }}
        >
          {sections.map((section) => (
            <Button
              key={section.to}
              {...link(section)}
              sx={{
                p: '8px 2px',
                gap: 1,
                flexDirection: 'column',
                minWidth: 0,
                minHeight: 64,
                borderRadius: 0,
                lineHeight: 1.2,
                // Inter: « Bibliothèque » in mono would not fit 78 px.
                fontFamily: bodyFontFamily,
                fontSize: '0.6875rem',
                fontWeight: 500,
                letterSpacing: 0,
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
                '&[aria-current="page"]': {
                  color: 'primary.main',
                  fontWeight: 700,
                  '&::before': { bgcolor: 'primary.main' },
                },
              }}
            >
              <WorkshopIcon icon={section.icon} fontSize="medium" />
              {t(section.label)}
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
        <DialogContent
          dividers
          // A link of the account settings opens its page under the dialog.
          onClick={(event) => {
            if ((event.target as Element).closest('a[href]')) setOpen(false)
          }}
        >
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
