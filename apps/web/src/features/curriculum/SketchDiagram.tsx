import { useId } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { SurfacePanel } from '../../components/SurfacePanel'
import { LessonSectionTitle, MetaLabel } from './LessonSectionTitle'

const color = (name: string) => `var(--mui-palette-${name}-main)`

/**
 * Dimensioned drawing of the first FreeCAD sketch, after the Stitch
 * « Schéma coté »: flame outline, cyan dimension lines and amber origin.
 */
export function SketchDiagram() {
  const { t } = useTranslation('curriculum')
  // Marker references need an id that is valid inside url().
  const arrow = `arrow-${useId().replace(/[^\w-]/g, '')}`
  const font = `${designTokens.font.mono}, ui-monospace, monospace`
  return (
    <SurfacePanel labelId="sketch-diagram">
      <Stack spacing={4}>
        <LessonSectionTitle
          id="sketch-diagram"
          icon="diagram"
          tone="info"
          aside={<MetaLabel>{t('diagramUnit')}</MetaLabel>}
        >
          {t('diagram')}
        </LessonSectionTitle>
        <Box component="figure" sx={{ m: 0 }}>
          <Box
            sx={{
              p: { xs: 3, sm: 5 },
              bgcolor: 'background.default',
              borderRadius: `${designTokens.radius.base * 1.5}px`,
              backgroundImage:
                'linear-gradient(to right, var(--mui-palette-divider) 1px, transparent 1px), linear-gradient(to bottom, var(--mui-palette-divider) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          >
            <Box
              component="svg"
              aria-hidden="true"
              viewBox="0 0 300 190"
              sx={{
                display: 'block',
                width: '100%',
                maxWidth: 480,
                mx: 'auto',
              }}
            >
              <defs>
                <marker
                  id={arrow}
                  viewBox="0 0 10 10"
                  refX="5"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path
                    d="M 0 1 L 10 5 L 0 9 z"
                    style={{ fill: color('info') }}
                  />
                </marker>
              </defs>
              <g
                strokeDasharray="3 3"
                opacity={0.6}
                style={{ stroke: color('secondary') }}
              >
                <line x1="20" y1="150" x2="280" y2="150" />
                <line x1="70" y1="20" x2="70" y2="175" />
              </g>
              <rect
                x="70"
                y="50"
                width="160"
                height="100"
                rx="2"
                strokeWidth="2.5"
                style={{
                  fill: `color-mix(in srgb, ${color('primary')} 12%, transparent)`,
                  stroke: color('primary'),
                }}
              />
              <g strokeWidth="1.5" style={{ stroke: color('info') }}>
                <line
                  x1="70"
                  y1="30"
                  x2="230"
                  y2="30"
                  markerStart={`url(#${arrow})`}
                  markerEnd={`url(#${arrow})`}
                />
                <line
                  x1="250"
                  y1="50"
                  x2="250"
                  y2="150"
                  markerStart={`url(#${arrow})`}
                  markerEnd={`url(#${arrow})`}
                />
              </g>
              <g
                strokeWidth="1"
                opacity={0.5}
                style={{ stroke: color('info') }}
              >
                <line x1="70" y1="36" x2="70" y2="46" />
                <line x1="230" y1="36" x2="230" y2="46" />
                <line x1="234" y1="50" x2="256" y2="50" />
                <line x1="234" y1="150" x2="256" y2="150" />
              </g>
              <g
                fontFamily={font}
                fontSize="14"
                fontWeight="600"
                style={{ fill: color('info') }}
              >
                <text x="150" y="20" textAnchor="middle">
                  {t('millimetres', { value: 40 })}
                </text>
                <text
                  x="268"
                  y="100"
                  textAnchor="middle"
                  transform="rotate(90 268 100)"
                >
                  {t('millimetres', { value: 25 })}
                </text>
              </g>
              <circle
                cx="70"
                cy="150"
                r="5"
                style={{ fill: color('secondary') }}
              />
            </Box>
          </Box>
          <Typography
            component="figcaption"
            variant="body2"
            color="text.secondary"
            sx={{ mt: 3 }}
          >
            {t('diagramCaption')}
          </Typography>
        </Box>
      </Stack>
    </SurfacePanel>
  )
}
