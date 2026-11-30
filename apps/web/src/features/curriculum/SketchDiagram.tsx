import { Box, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { SurfacePanel } from '../../components/SurfacePanel'

export function SketchDiagram() {
  const { t } = useTranslation('curriculum')
  return (
    <SurfacePanel labelId="sketch-diagram">
      <Stack spacing={3}>
        <Typography id="sketch-diagram" component="h2" variant="h5">
          {t('diagram')}
        </Typography>
        <Box component="figure" sx={{ m: 0 }}>
          <Box
            aria-hidden="true"
            sx={{
              display: 'grid',
              placeItems: 'center',
              p: { xs: 6, sm: 8 },
              bgcolor: 'background.default',
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              color: 'info.main',
              backgroundImage:
                'linear-gradient(to right, var(--mui-palette-divider) 1px, transparent 1px), linear-gradient(to bottom, var(--mui-palette-divider) 1px, transparent 1px)',
              backgroundSize: '16px 16px',
            }}
          >
            <Box
              sx={{
                width: 'min(80%, 340px)',
                aspectRatio: '40 / 25',
                position: 'relative',
                border: '2px solid currentColor',
                bgcolor:
                  'color-mix(in srgb, var(--mui-palette-info-main) 12%, var(--mui-palette-background-default))',
              }}
            >
              <Typography
                variant="overline"
                sx={{
                  position: 'absolute',
                  left: '50%',
                  top: -26,
                  transform: 'translateX(-50%)',
                  textWrap: 'nowrap',
                }}
              >
                {t('millimetres', { value: 40 })}
              </Typography>
              <Typography
                variant="overline"
                sx={{
                  position: 'absolute',
                  left: '100%',
                  top: '50%',
                  ml: 1,
                  transform: 'translateY(-50%)',
                  textWrap: 'nowrap',
                }}
              >
                {t('millimetres', { value: 25 })}
              </Typography>
              <Box
                sx={{
                  position: 'absolute',
                  left: -5,
                  bottom: -5,
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                }}
              />
            </Box>
          </Box>
          <Typography
            component="figcaption"
            variant="body2"
            color="text.secondary"
            sx={{ mt: 2 }}
          >
            {t('diagramCaption')}
          </Typography>
        </Box>
      </Stack>
    </SurfacePanel>
  )
}
