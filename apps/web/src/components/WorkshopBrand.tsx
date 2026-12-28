import { Box, Stack, type Theme, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { WorkshopIcon } from './WorkshopIcon'

/**
 * Below 600 px the compact brand keeps only the flame: the name is left to
 * screen readers rather than cut off by the account pill.
 */
const nameHiddenOnPhones = (theme: Theme) => ({
  [theme.breakpoints.down('sm')]: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
  },
})

export function WorkshopBrand({
  showTagline = true,
  compact = false,
}: {
  showTagline?: boolean
  /** In the narrow header bar: the name gives way to the account pill. */
  compact?: boolean
}) {
  const { t } = useTranslation('common')
  return (
    <Stack
      direction="row"
      spacing={3}
      sx={{ alignItems: 'center', minWidth: 0 }}
    >
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 38,
          height: 38,
          flexShrink: 0,
          borderRadius: 2,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
        }}
      >
        <WorkshopIcon icon="flame" />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="h6"
          sx={[{ lineHeight: 1.05 }, compact && nameHiddenOnPhones]}
        >
          {t('brand')}
        </Typography>
        {showTagline && (
          <Typography
            variant="overline"
            color="info.main"
            sx={{ display: 'block', lineHeight: 1.6 }}
          >
            {t('workshop')}
          </Typography>
        )}
      </Box>
    </Stack>
  )
}
