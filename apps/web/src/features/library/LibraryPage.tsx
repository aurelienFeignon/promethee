import { useId, useRef, useState } from 'react'
import { Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { PageControls } from '../../components/PageControls'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { ArtifactPreviewDialog } from './ArtifactPreviewDialog'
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
      <PageHeading title={t('title')} />
      <QueryState
        loading={files.isPending}
        loadingText={t('loading')}
        error={files.error}
        fetching={files.isFetching}
        retry={() => void files.refetch()}
      />
      {files.data?.entries.length === 0 && (
        <Typography>{t('empty')}</Typography>
      )}
      {files.data?.entries.map((artifact) => (
        <SurfacePanel key={artifact.id}>
          <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
            <Typography component="h2" variant="h5">
              {artifact.filename}
            </Typography>
            <Typography color="text.secondary">
              {t('metadata', {
                size: Math.ceil(artifact.size / 1024),
                triangles: artifact.triangles,
              })}
            </Typography>
            <Typography color="text.secondary">
              {t('by', { name: artifact.uploadedBy })}
            </Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Button
                variant="outlined"
                onClick={() => {
                  setPreviewed(artifact)
                  setPreviewOpen(true)
                }}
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
            </Stack>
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
          <TextField
            id={`${id}-file`}
            inputRef={input}
            type="file"
            label={t('fileLabel')}
            helperText={t('uploadHelp')}
            required
            disabled={upload.isPending}
            slotProps={{
              htmlInput: { accept: '.stl' },
              inputLabel: { shrink: true },
            }}
            onChange={() => {
              upload.reset()
              setFile(input.current?.files?.[0] ?? null)
            }}
          />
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
            sx={{ alignSelf: 'flex-start', minHeight: designTokens.touchSize }}
          >
            {t(upload.isPending ? 'uploading' : 'upload')}
          </Button>
        </Stack>
      </SurfacePanel>
    </Stack>
  )
}
