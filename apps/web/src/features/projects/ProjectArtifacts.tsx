import { useId, useRef, useState } from 'react'
import { Alert, Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  createApiClient,
  maxArtifactPageSize,
  maxProjectArtifacts,
} from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { ArtifactPreviewDialog } from '../library/ArtifactPreviewDialog'
import type { PreviewedArtifact } from '../library/ArtifactPreviewDialog'

type Notice = 'attached' | 'detached' | null

export function ProjectArtifacts({
  userId,
  projectId,
}: {
  userId: string
  projectId: string
}) {
  const { t, i18n } = useTranslation(['projects', 'library'])
  const queryClient = useQueryClient()
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [selected, setSelected] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [previewed, setPreviewed] = useState<PreviewedArtifact | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const key = ['project-artifacts', userId, projectId]
  const attached = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => client.listProjectArtifacts(projectId, signal),
    retry: false,
  })
  // The selector offers the most recent library files.
  const library = useQuery({
    queryKey: ['artifacts', userId, 'recent'],
    queryFn: ({ signal }) =>
      client.listArtifacts(1, signal, maxArtifactPageSize),
    retry: false,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })
  const attach = useMutation({
    mutationFn: (artifactId: string) =>
      client.attachProjectArtifact(projectId, artifactId),
    async onSuccess() {
      setSelected('')
      setNotice('attached')
      await refresh()
    },
  })
  const detach = useMutation({
    mutationFn: (artifactId: string) =>
      client.detachProjectArtifact(projectId, artifactId),
    async onSuccess() {
      setNotice('detached')
      heading.current?.focus()
      await refresh()
    },
  })
  const attachedIds = new Set(attached.data?.entries.map(({ id }) => id))
  const candidates =
    library.data?.entries.filter(({ id }) => !attachedIds.has(id)) ?? []
  const full = (attached.data?.entries.length ?? 0) >= maxProjectArtifacts

  return (
    <SurfacePanel labelId={titleId}>
      <Stack spacing={3} sx={{ overflowWrap: 'anywhere' }}>
        <Typography
          id={titleId}
          ref={heading}
          tabIndex={-1}
          component="h2"
          variant="h5"
        >
          {t('files')}
        </Typography>
        <QueryState
          loading={attached.isPending}
          loadingText={t('loadingFiles')}
          error={attached.error}
          fetching={attached.isFetching}
          retry={() => void attached.refetch()}
        />
        {notice && (
          <Alert severity="success" role="status">
            {t(notice === 'attached' ? 'fileAttached' : 'fileDetached')}
          </Alert>
        )}
        {attached.data?.entries.length === 0 && (
          <Typography color="text.secondary">{t('noFiles')}</Typography>
        )}
        {Boolean(attached.data?.entries.length) && (
          <Stack component="ul" spacing={3} sx={{ m: 0, p: 0 }}>
            {attached.data?.entries.map((artifact) => (
              <Stack
                component="li"
                key={artifact.id}
                spacing={1}
                sx={{
                  listStyle: 'none',
                  bgcolor: 'action.hover',
                  borderRadius: `${designTokens.radius.base}px`,
                  p: 3,
                }}
              >
                <Typography component="h3" variant="subtitle1">
                  {artifact.filename}
                </Typography>
                <Typography color="text.secondary">
                  {t('library:metadata', {
                    size: Math.ceil(artifact.size / 1024),
                    triangles: artifact.triangles,
                  })}
                </Typography>
                <Typography color="text.secondary">
                  {t('attachedBy', { name: artifact.attachedBy })}
                </Typography>
                <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, pt: 1 }}>
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setPreviewed(artifact)
                      setPreviewOpen(true)
                    }}
                    sx={{ minHeight: designTokens.touchSize }}
                  >
                    {t('library:preview', { name: artifact.filename })}
                  </Button>
                  <Button
                    href={client.artifactDownloadUrl(artifact.id)}
                    download
                    sx={{ minHeight: designTokens.touchSize }}
                  >
                    {t('library:download', { name: artifact.filename })}
                  </Button>
                  <Button
                    color="error"
                    disabled={detach.isPending}
                    onClick={() => {
                      setNotice(null)
                      detach.mutate(artifact.id)
                    }}
                    sx={{ minHeight: designTokens.touchSize }}
                  >
                    {t('detachFile', { name: artifact.filename })}
                  </Button>
                </Stack>
              </Stack>
            ))}
          </Stack>
        )}
        <QueryState
          loading={false}
          loadingText=""
          error={detach.error}
          fetching={detach.isPending}
          retry={() => {
            if (detach.variables) detach.mutate(detach.variables)
          }}
        />
        <ArtifactPreviewDialog
          artifact={previewed}
          open={previewOpen}
          client={client}
          onClose={() => setPreviewOpen(false)}
        />
        <Stack
          component="form"
          spacing={3}
          onSubmit={(event) => {
            event.preventDefault()
            if (selected && !attach.isPending) {
              setNotice(null)
              attach.mutate(selected)
            }
          }}
        >
          <Typography component="h3" variant="h6">
            {t('attachTitle')}
          </Typography>
          <QueryState
            loading={library.isPending}
            loadingText={t('library:loading')}
            error={library.error}
            fetching={library.isFetching}
            retry={() => void library.refetch()}
          />
          {library.data?.entries.length === 0 && (
            <Typography color="text.secondary">
              {t('emptyLibrary')}{' '}
              <Link to="/library" style={{ color: 'inherit' }}>
                {t('openLibrary')}
              </Link>
            </Typography>
          )}
          {library.data && library.data.entries.length > 0 && (
            <>
              <TextField
                id={`${titleId}-file`}
                select
                label={t('libraryFile')}
                value={selected}
                required
                disabled={attach.isPending || full}
                helperText={t(full ? 'filesFull' : 'attachHelp', {
                  limit: maxProjectArtifacts,
                  count: maxArtifactPageSize,
                })}
                onChange={(event) => {
                  attach.reset()
                  setSelected(event.target.value)
                }}
                slotProps={{ select: { native: true } }}
              >
                <option value="">{t('chooseFile')}</option>
                {candidates.map((artifact) => (
                  <option key={artifact.id} value={artifact.id}>
                    {t('fileOption', {
                      name: artifact.filename,
                      author: artifact.uploadedBy,
                    })}
                  </option>
                ))}
              </TextField>
              <QueryState
                loading={false}
                loadingText=""
                error={attach.error}
                fetching={attach.isPending}
                retry={() => {
                  if (selected) attach.mutate(selected)
                }}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={!selected || attach.isPending || full}
                sx={{
                  alignSelf: 'flex-start',
                  minHeight: designTokens.touchSize,
                }}
              >
                {t(attach.isPending ? 'attaching' : 'attachFile')}
              </Button>
            </>
          )}
        </Stack>
      </Stack>
    </SurfacePanel>
  )
}
