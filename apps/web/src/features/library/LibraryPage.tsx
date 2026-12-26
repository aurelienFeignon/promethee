import { useId, useRef, useState } from 'react'
import { Button, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { createApiClient, printSlipPath } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { PageControls } from '../../components/PageControls'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { EmptyState } from '../../components/EmptyState'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { ArtifactPreviewDialog } from './ArtifactPreviewDialog'
import { ArtifactSummary } from './ArtifactSummary'
import { TemplatesSection } from '../templates/TemplatesSection'
import type { PreviewedArtifact } from './ArtifactPreviewDialog'

export function LibraryPage({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation('library')
  const queryClient = useQueryClient()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [page, setPage] = useState(1)
  const [previewed, setPreviewed] = useState<PreviewedArtifact | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const files = useQuery({
    queryKey: ['artifacts', userId, page],
    queryFn: ({ signal }) => client.listArtifacts(page, signal),
    retry: false,
  })
  const upload = useMutation({
    mutationFn: (selected: File) =>
      client.uploadArtifact(selected.name, selected),
    async onSuccess() {
      setFile(null)
      if (input.current) input.current.value = ''
      setPage(1)
      await queryClient.invalidateQueries({ queryKey: ['artifacts', userId] })
    },
  })

  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <PageHeading eyebrow={t('eyebrow')} title={t('title')} />
      <TemplatesSection />
      <QueryState
        loading={files.isPending}
        loadingText={t('loading')}
        error={files.error}
        fetching={files.isFetching}
        retry={() => void files.refetch()}
      />
      {files.data?.entries.length === 0 && (
        <EmptyState icon="library" title={t('empty')} />
      )}
      {files.data?.entries.map((artifact) => (
        <SurfacePanel key={artifact.id}>
          <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
            <ArtifactSummary
              artifact={artifact}
              client={client}
              heading="h2"
              details={t('by', { name: artifact.uploadedBy })}
              action={
                <Button
                  component={RouterLink}
                  to={printSlipPath(artifact.id)}
                  startIcon={<WorkshopIcon icon="steps" />}
                >
                  {t('printPrepare', { name: artifact.filename })}
                </Button>
              }
              onPreview={() => {
                setPreviewed(artifact)
                setPreviewOpen(true)
              }}
            />
          </Stack>
        </SurfacePanel>
      ))}
      <ArtifactPreviewDialog
        artifact={previewed}
        open={previewOpen}
        client={client}
        onClose={() => setPreviewOpen(false)}
      />
      <PageControls
        page={page}
        hasMore={files.data?.hasMore ?? false}
        onPageChange={setPage}
      />
      <SurfacePanel labelId={id}>
        <Stack
          component="form"
          spacing={3}
          onSubmit={(event) => {
            event.preventDefault()
            if (file && !upload.isPending) upload.mutate(file)
          }}
        >
          <Typography component="h2" variant="h5" id={id}>
            {t('uploadTitle')}
          </Typography>
          <Stack spacing={2}>
            <Typography
              component="label"
              htmlFor={`${id}-file`}
              variant="subtitle2"
            >
              {t('fileLabel')}
            </Typography>
            {/* The browser's own control would show its language, not ours. */}
            <input
              ref={input}
              id={`${id}-file`}
              type="file"
              accept=".stl"
              hidden
              aria-describedby={`${id}-file-help`}
              disabled={upload.isPending}
              onChange={({ currentTarget }) => {
                upload.reset()
                setFile(currentTarget.files?.[0] ?? null)
              }}
            />
            <Stack
              direction="row"
              spacing={3}
              useFlexGap
              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
              <Button
                variant="outlined"
                disabled={upload.isPending}
                aria-describedby={`${id}-file-name ${id}-file-help`}
                onClick={() => input.current?.click()}
                startIcon={<WorkshopIcon icon="add" />}
              >
                {t('chooseFile')}
              </Button>
              <Typography
                id={`${id}-file-name`}
                color={file ? 'text.primary' : 'text.secondary'}
                sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
              >
                {file?.name ?? t('noFile')}
              </Typography>
            </Stack>
            <Typography
              id={`${id}-file-help`}
              variant="body2"
              color="text.secondary"
            >
              {t('uploadHelp')}
            </Typography>
          </Stack>
          <QueryState
            loading={false}
            loadingText=""
            error={upload.error}
            fetching={upload.isPending}
            retry={() => {
              if (file) upload.mutate(file)
            }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={!file || upload.isPending}
            sx={{ alignSelf: 'flex-start' }}
          >
            {t(upload.isPending ? 'uploading' : 'upload')}
          </Button>
        </Stack>
      </SurfacePanel>
    </Stack>
  )
}
