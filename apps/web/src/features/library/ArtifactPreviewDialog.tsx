import { useId, useMemo } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useFullScreenDialog } from '../../components/useFullScreenDialog'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { createApiClient } from '@promethee/api-client'
import { QueryState } from '../../components/QueryState'
import { parseBinaryStl, stlDimensions } from './stl'
import { StlPreview } from './StlPreview'

export interface PreviewedArtifact {
  id: string
  filename: string
}

export function ArtifactPreviewDialog({
  artifact,
  open,
  client,
  onClose,
}: {
  artifact: PreviewedArtifact | null
  open: boolean
  client: ReturnType<typeof createApiClient>
  onClose: () => void
}) {
  const { t } = useTranslation(['library', 'common'])
  const fullScreen = useFullScreenDialog()
  const titleId = useId()
  const descriptionId = useId()
  const content = useQuery({
    queryKey: ['artifact-content', artifact?.id],
    queryFn: ({ signal }) => client.getArtifactContent(artifact!.id, signal),
    enabled: open && artifact !== null,
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
  })
  const mesh = useMemo(
    () => (content.data ? parseBinaryStl(content.data) : null),
    [content.data],
  )
  const dimensions = mesh ? stlDimensions(mesh) : null

  return (
    <Dialog
      open={open && artifact !== null}
      onClose={onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="md"
      aria-labelledby={titleId}
    >
      <DialogTitle id={titleId} sx={{ overflowWrap: 'anywhere' }}>
        {t('previewTitle', { name: artifact?.filename ?? '' })}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          <QueryState
            loading={content.isPending && content.fetchStatus !== 'idle'}
            loadingText={t('previewLoading')}
            error={content.error}
            fetching={content.isFetching}
            retry={() => void content.refetch()}
          />
          {content.data && !mesh && (
            <Alert severity="error">{t('previewInvalid')}</Alert>
          )}
          {mesh && dimensions && (
            <>
              <Typography id={descriptionId}>
                {t('dimensions', {
                  x: dimensions[0],
                  y: dimensions[1],
                  z: dimensions[2],
                  triangles: mesh.triangles,
                })}
              </Typography>
              <StlPreview
                mesh={mesh}
                label={t('viewerLabel', { name: artifact?.filename ?? '' })}
                descriptionId={descriptionId}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {artifact && (
          <Button href={client.artifactDownloadUrl(artifact.id)} download>
            {t('download', { name: artifact.filename })}
          </Button>
        )}
        <Button onClick={onClose}>{t('common:close')}</Button>
      </DialogActions>
    </Dialog>
  )
}
