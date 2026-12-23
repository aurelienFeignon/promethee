import { useId, useRef, useState } from 'react'
import { Alert, Button, Stack, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient, maxArtifactPageSize } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { LessonSectionTitle } from './LessonSectionTitle'
import { ArtifactPicker } from '../library/ArtifactPicker'
import { ArtifactPreviewDialog } from '../library/ArtifactPreviewDialog'
import { ArtifactSummary, insetArtifactSx } from '../library/ArtifactSummary'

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
  const { t, i18n } = useTranslation('curriculum')
  const queryClient = useQueryClient()
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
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
      client.listArtifacts(1, signal, {
        size: maxArtifactPageSize,
        mine: true,
      }),
    staleTime: 60_000,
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
        <LessonSectionTitle
          id={titleId}
          ref={heading}
          icon="library"
          tone="success"
        >
          {t('realizationTitle')}
        </LessonSectionTitle>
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
          <Stack spacing={1} sx={insetArtifactSx}>
            <ArtifactSummary
              artifact={realization}
              client={client}
              heading="h3"
              onPreview={() => setPreviewOpen(true)}
              action={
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
              }
            />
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
          <ArtifactPicker
            id={`${titleId}-file`}
            files={mine}
            options={candidates.map(({ id, filename }) => ({
              id,
              label: filename,
            }))}
            label={t('realizationFile')}
            help={t('realizationFileHelp', { count: maxArtifactPageSize })}
            placeholder={t('realizationChoose')}
            emptyText={t('realizationNoFiles')}
            emptyLink={t('realizationOpenLibrary')}
            submitLabel={t(
              save.isPending
                ? 'savingRealization'
                : realization
                  ? 'replaceRealization'
                  : 'saveRealization',
            )}
            pending={save.isPending}
            error={save.error}
            onChange={save.reset}
            onSubmit={(artifactId) => {
              setNotice(null)
              return save.mutateAsync(artifactId)
            }}
          />
        )}
      </Stack>
    </SurfacePanel>
  )
}
