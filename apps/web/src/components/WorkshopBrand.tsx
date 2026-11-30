import { Box, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { WorkshopIcon } from './WorkshopIcon'

export function WorkshopBrand({
  showTagline = true,
}: {
  showTagline?: boolean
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
        <Typography variant="h6" sx={{ lineHeight: 1.05 }}>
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
