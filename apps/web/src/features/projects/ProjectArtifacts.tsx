import { useId, useRef, useState } from 'react'
import { Alert, Button, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { ArtifactPicker } from '../library/ArtifactPicker'
import { ArtifactPreviewDialog } from '../library/ArtifactPreviewDialog'
import type { PreviewedArtifact } from '../library/ArtifactPreviewDialog'
import { ArtifactSummary, insetArtifactSx } from '../library/ArtifactSummary'

type Notice = 'attached' | 'detached' | null

export function ProjectArtifacts({
  userId,
  projectId,
}: {
  userId: string
  projectId: string
}) {
  const { t, i18n } = useTranslation('projects')
  const queryClient = useQueryClient()
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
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
      client.listArtifacts(1, signal, { size: maxArtifactPageSize }),
    staleTime: 60_000,
    retry: false,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })
  const attach = useMutation({
    mutationFn: (artifactId: string) =>
      client.attachProjectArtifact(projectId, artifactId),
    async onSuccess() {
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
                sx={insetArtifactSx}
              >
                <ArtifactSummary
                  artifact={artifact}
                  client={client}
                  heading="h3"
                  details={t('attachedBy', { name: artifact.attachedBy })}
                  onPreview={() => {
                    setPreviewed(artifact)
                    setPreviewOpen(true)
                  }}
                  action={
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
                  }
                />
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
        <ArtifactPicker
          id={`${titleId}-file`}
          files={library}
          options={candidates.map((artifact) => ({
            id: artifact.id,
            label: t('fileOption', {
              name: artifact.filename,
              author: artifact.uploadedBy,
            }),
          }))}
          title={t('attachTitle')}
          label={t('libraryFile')}
          help={t(full ? 'filesFull' : 'attachHelp', {
            limit: maxProjectArtifacts,
            count: maxArtifactPageSize,
          })}
          placeholder={t('chooseFile')}
          emptyText={t('emptyLibrary')}
          emptyLink={t('openLibrary')}
          submitLabel={t(attach.isPending ? 'attaching' : 'attachFile')}
          pending={attach.isPending}
          error={attach.error}
          disabled={full}
          onChange={attach.reset}
          onSubmit={(artifactId) => {
            setNotice(null)
            return attach.mutateAsync(artifactId)
          }}
        />
      </Stack>
    </SurfacePanel>
  )
}
