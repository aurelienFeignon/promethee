import { Component, Suspense, lazy } from 'react'
import type { ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { StlMesh } from './stl'

// three.js is only downloaded when a preview is shown.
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

/**
 * The three.js view of a mesh, loaded on demand, with its help line. The
 * caller gives the text alternative (`descriptionId`): without WebGL, or
 * when the view fails, a message replaces it and the text stays.
 */
export function StlPreview({
  mesh,
  label,
  descriptionId,
}: {
  mesh: StlMesh
  label: string
  descriptionId: string
}) {
  const { t } = useTranslation('library')
  return (
    <>
      <ViewerBoundary
        fallback={<Alert severity="info">{t('previewUnavailable')}</Alert>}
      >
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
          <StlViewer mesh={mesh} label={label} descriptionId={descriptionId} />
        </Suspense>
      </ViewerBoundary>
      <Typography color="text.secondary">{t('viewerHelp')}</Typography>
    </>
  )
}
