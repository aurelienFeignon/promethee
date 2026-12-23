import { Component, Suspense, lazy, useId, useMemo } from 'react'
import type { ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { createApiClient } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { parseBinaryStl, stlDimensions } from './stl'

// three.js is only downloaded when a preview is opened.
const StlViewer = lazy(() =>
  import('./StlViewer').then(({ StlViewer }) => ({ default: StlViewer })),
)

class ViewerBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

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
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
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
  const unavailable = <Alert severity="info">{t('previewUnavailable')}</Alert>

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
              <ViewerBoundary fallback={unavailable}>
                <Suspense
                  fallback={
                    <Stack
                      direction="row"
                      spacing={2}
                      sx={{ alignItems: 'center' }}
                      role="status"
                    >
                      <CircularProgress size={18} aria-hidden="true" />
                      <span>{t('viewerLoading')}</span>
                    </Stack>
                  }
                >
                  <StlViewer
                    mesh={mesh}
                    label={t('viewerLabel', {
                      name: artifact?.filename ?? '',
                    })}
                    descriptionId={descriptionId}
                  />
                </Suspense>
              </ViewerBoundary>
              <Typography color="text.secondary">{t('viewerHelp')}</Typography>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {artifact && (
          <Button
            href={client.artifactDownloadUrl(artifact.id)}
            download
            sx={{ minHeight: designTokens.touchSize }}
          >
            {t('download', { name: artifact.filename })}
          </Button>
        )}
        <Button onClick={onClose} sx={{ minHeight: designTokens.touchSize }}>
          {t('common:close')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
