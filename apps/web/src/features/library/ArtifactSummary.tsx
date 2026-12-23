import type { ReactNode } from 'react'
import { Button, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { createApiClient } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'

interface SummarizedArtifact {
  id: string
  filename: string
  size: number
  triangles: number
}

/** Name, metadata, preview and download of a library file. */
export function ArtifactSummary({
  artifact,
  client,
  heading,
  details,
  action,
  onPreview,
}: {
  artifact: SummarizedArtifact
  client: ReturnType<typeof createApiClient>
  heading: 'h2' | 'h3'
  details?: ReactNode
  action?: ReactNode
  onPreview: () => void
}) {
  const { t } = useTranslation('library')
  return (
    <>
      <Typography
        component={heading}
        variant={heading === 'h2' ? 'h5' : 'subtitle1'}
      >
        {artifact.filename}
      </Typography>
      <Typography color="text.secondary">
        {t('metadata', {
          size: Math.ceil(artifact.size / 1024),
          triangles: artifact.triangles,
        })}
      </Typography>
      {details && <Typography color="text.secondary">{details}</Typography>}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button
          variant="outlined"
          onClick={onPreview}
          sx={{ minHeight: designTokens.touchSize }}
        >
          {t('preview', { name: artifact.filename })}
        </Button>
        <Button
          href={client.artifactDownloadUrl(artifact.id)}
          download
          sx={{ minHeight: designTokens.touchSize }}
        >
          {t('download', { name: artifact.filename })}
        </Button>
        {action}
      </Stack>
    </>
  )
}

/** Inset surface for a file listed inside a panel. */
export const insetArtifactSx = {
  listStyle: 'none',
  bgcolor: 'action.hover',
  borderRadius: `${designTokens.radius.base}px`,
  p: 3,
} as const
