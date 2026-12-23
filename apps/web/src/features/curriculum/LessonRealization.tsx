import { useId, useRef, useState } from 'react'
import { Alert, Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createApiClient, maxArtifactPageSize } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { ArtifactPreviewDialog } from '../library/ArtifactPreviewDialog'

interface Props {
  userId: string
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

type Notice = 'saved' | 'removed' | null
type RealizationState = Awaited<
  ReturnType<ReturnType<typeof createApiClient>['getRealization']>
>

export function LessonRealization({
  userId,
  courseSlug,
  moduleSlug,
  lessonSlug,
}: Props) {
  const { t, i18n } = useTranslation(['curriculum', 'library'])
  const queryClient = useQueryClient()
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [selected, setSelected] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const queryKey = [
    'lesson-realization',
    userId,
    courseSlug,
    moduleSlug,
    lessonSlug,
  ]
  const current = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      client.getRealization(courseSlug, moduleSlug, lessonSlug, signal),
    retry: false,
  })
  const mine = useQuery({
    queryKey: ['artifacts', userId, 'mine'],
    queryFn: ({ signal }) =>
      client.listArtifacts(1, signal, maxArtifactPageSize, true),
    retry: false,
  })
  async function refresh(data: RealizationState) {
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, data)
    void queryClient.invalidateQueries({
      queryKey: ['learning-history', userId],
    })
  }
  const save = useMutation({
    mutationFn: (artifactId: string) =>
      client.saveRealization(courseSlug, moduleSlug, lessonSlug, artifactId),
    async onSuccess(data) {
      setSelected('')
      setNotice('saved')
      await refresh(data)
    },
  })
  const remove = useMutation({
    mutationFn: () =>
      client.removeRealization(courseSlug, moduleSlug, lessonSlug),
    async onSuccess() {
      setNotice('removed')
      heading.current?.focus()
      await refresh({ realization: null })
    },
  })
  const realization = current.data?.realization ?? null
  const candidates =
    mine.data?.entries.filter(({ id }) => id !== realization?.id) ?? []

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
          {t('realizationTitle')}
        </Typography>
        <Typography color="text.secondary">{t('realizationHelp')}</Typography>
        <QueryState
          loading={current.isPending}
          loadingText={t('realizationLoading')}
          error={current.error}
          fetching={current.isFetching}
          retry={() => void current.refetch()}
        />
        {notice && (
          <Alert severity="success" role="status">
            {t(notice === 'saved' ? 'realizationSaved' : 'realizationRemoved')}
          </Alert>
        )}
        {current.isSuccess && !realization && (
          <Typography>{t('realizationEmpty')}</Typography>
        )}
        {realization && (
          <Stack
            spacing={1}
            sx={{
              bgcolor: 'action.hover',
              borderRadius: `${designTokens.radius.base}px`,
              p: 3,
            }}
          >
            <Typography component="h3" variant="subtitle1">
              {realization.filename}
            </Typography>
            <Typography color="text.secondary">
              {t('library:metadata', {
                size: Math.ceil(realization.size / 1024),
                triangles: realization.triangles,
              })}
            </Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, pt: 1 }}>
              <Button
                variant="outlined"
                onClick={() => setPreviewOpen(true)}
                sx={{ minHeight: designTokens.touchSize }}
              >
                {t('library:preview', { name: realization.filename })}
              </Button>
              <Button
                href={client.artifactDownloadUrl(realization.id)}
                download
                sx={{ minHeight: designTokens.touchSize }}
              >
                {t('library:download', { name: realization.filename })}
              </Button>
              <Button
                color="error"
                disabled={remove.isPending}
                onClick={() => {
                  setNotice(null)
                  remove.mutate()
                }}
                sx={{ minHeight: designTokens.touchSize }}
              >
                {t('removeRealization', { name: realization.filename })}
              </Button>
            </Stack>
          </Stack>
        )}
        <QueryState
          loading={false}
          loadingText=""
          error={remove.error}
          fetching={remove.isPending}
          retry={() => remove.mutate()}
        />
        <ArtifactPreviewDialog
          artifact={realization}
          open={previewOpen}
          client={client}
          onClose={() => setPreviewOpen(false)}
        />
        {current.isSuccess && (
          <Stack
            component="form"
            spacing={3}
            onSubmit={(event) => {
              event.preventDefault()
              if (selected && !save.isPending) {
                setNotice(null)
                save.mutate(selected)
              }
            }}
          >
            <QueryState
              loading={mine.isPending}
              loadingText={t('library:loading')}
              error={mine.error}
              fetching={mine.isFetching}
              retry={() => void mine.refetch()}
            />
            {mine.data?.entries.length === 0 && (
              <Typography color="text.secondary">
                {t('realizationNoFiles')}{' '}
                <Link to="/library" style={{ color: 'inherit' }}>
                  {t('realizationOpenLibrary')}
                </Link>
              </Typography>
            )}
            {candidates.length > 0 && (
              <>
                <TextField
                  id={`${titleId}-file`}
                  select
                  label={t('realizationFile')}
                  value={selected}
                  required
                  disabled={save.isPending}
                  helperText={t('realizationFileHelp', {
                    count: maxArtifactPageSize,
                  })}
                  onChange={(event) => {
                    save.reset()
                    setSelected(event.target.value)
                  }}
                  slotProps={{ select: { native: true } }}
                >
                  <option value="">{t('realizationChoose')}</option>
                  {candidates.map((artifact) => (
                    <option key={artifact.id} value={artifact.id}>
                      {artifact.filename}
                    </option>
                  ))}
                </TextField>
                <QueryState
                  loading={false}
                  loadingText=""
                  error={save.error}
                  fetching={save.isPending}
                  retry={() => {
                    if (selected) save.mutate(selected)
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  disabled={!selected || save.isPending}
                  sx={{
                    alignSelf: 'flex-start',
                    minHeight: designTokens.touchSize,
                  }}
                >
                  {t(
                    save.isPending
                      ? 'savingRealization'
                      : realization
                        ? 'replaceRealization'
                        : 'saveRealization',
                  )}
                </Button>
              </>
            )}
          </Stack>
        )}
      </Stack>
    </SurfacePanel>
  )
}
