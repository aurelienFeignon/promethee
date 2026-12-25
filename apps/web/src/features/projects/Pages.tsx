import { useId, useState } from 'react'
import { Box, Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { ProjectArtifacts } from './ProjectArtifacts'
import { ProjectBoard } from './ProjectBoard'
import { PlanProposals } from './PlanProposals'
import { ProjectMaterials } from '../materials/ProjectMaterials'
import { PageControls } from '../../components/PageControls'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { EmptyState } from '../../components/EmptyState'
import { useDeclareSubject } from '../assistant/AssistantSubject'
import { WorkshopIcon } from '../../components/WorkshopIcon'

function useProjects() {
  const { t, i18n } = useTranslation('projects')
  return {
    t,
    client: createApiClient({
      getLanguage: () => resolveLocale(i18n.resolvedLanguage),
    }),
  }
}

function NewProjectForm({
  userId,
  titleId,
}: {
  userId: string
  titleId: string
}) {
  const { t, client } = useProjects()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const heading = useId()
  const form = useForm({ defaultValues: { title: '', description: '' } })
  const { ref: titleRef, ...title } = form.register('title', {
    validate: (value) => Boolean(value.trim()) || t('missingTitle'),
  })
  const { ref: descriptionRef, ...description } = form.register('description')
  const creation = useMutation({
    mutationFn: client.createProject,
    async onSuccess(project) {
      queryClient.setQueryData(['project', userId, project.id], project)
      void queryClient.invalidateQueries({ queryKey: ['projects', userId] })
      await navigate(`/projects/${project.id}`)
    },
  })
  const submit = form.handleSubmit((values) => {
    if (!creation.isPending) creation.mutate(values)
  })

  return (
    <SurfacePanel labelId={heading}>
      <Stack component="form" spacing={3} onSubmit={submit}>
        <Typography id={heading} component="h2" variant="h5">
          {t('newProject')}
        </Typography>
        <TextField
          {...title}
          inputRef={titleRef}
          id={titleId}
          label={t('titleLabel')}
          required
          error={Boolean(form.formState.errors.title)}
          helperText={form.formState.errors.title?.message}
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
        <TextField
          {...description}
          inputRef={descriptionRef}
          label={t('description')}
          multiline
          minRows={3}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
        <QueryState
          loading={false}
          loadingText=""
          error={creation.error}
          fetching={creation.isPending}
          retry={() => void submit()}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={creation.isPending}
          sx={{ alignSelf: 'flex-start' }}
        >
          {t(creation.isPending ? 'creating' : 'create')}
        </Button>
      </Stack>
    </SurfacePanel>
  )
}

export function ProjectsPage({ userId }: { userId: string }) {
  const { t, client } = useProjects()
  const [page, setPage] = useState(1)
  const titleId = useId()
  const list = useQuery({
    queryKey: ['projects', userId, page],
    queryFn: ({ signal }) => client.listProjects(page, signal),
    retry: false,
  })
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <PageHeading
        eyebrow={t('eyebrow')}
        title={t('title')}
        action={
          <Stack
            direction="row"
            spacing={2}
            useFlexGap
            sx={{ flexWrap: 'wrap' }}
          >
            <Button
              component={Link}
              to="/workshop/inventory"
              variant="outlined"
              startIcon={<WorkshopIcon icon="inventory" />}
            >
              {t('inventory')}
            </Button>
            {/* The form stays on the page: the action leads to its first field. */}
            <Button
              variant="contained"
              startIcon={<WorkshopIcon icon="add" />}
              onClick={() => document.getElementById(titleId)?.focus()}
            >
              {t('newProject')}
            </Button>
          </Stack>
        }
      />
      <QueryState
        loading={list.isPending}
        loadingText={t('loading')}
        error={list.error}
        fetching={list.isFetching}
        retry={() => void list.refetch()}
      />
      {list.data?.entries.length === 0 && (
        <EmptyState icon="projects" tone="primary" title={t('empty')} />
      )}
      {Boolean(list.data?.entries.length) && (
        <Box
          sx={{
            display: 'grid',
            gap: 4,
            gridTemplateColumns: {
              sm: 'repeat(auto-fit, minmax(min(100%, 19rem), 1fr))',
            },
          }}
        >
          {list.data?.entries.map((project) => (
            <SurfacePanel key={project.id}>
              <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
                <Typography component="h2" variant="h5">
                  <Link
                    to={`/projects/${project.id}`}
                    style={{ color: 'inherit' }}
                  >
                    {project.title}
                  </Link>
                </Typography>
                <Typography color="text.secondary">
                  {t('createdBy', { name: project.createdBy })}
                </Typography>
              </Stack>
            </SurfacePanel>
          ))}
        </Box>
      )}
      <PageControls
        page={page}
        hasMore={list.data?.hasMore ?? false}
        onPageChange={setPage}
      />
      <NewProjectForm userId={userId} titleId={titleId} />
    </Stack>
  )
}

export function ProjectPage({ userId }: { userId: string }) {
  const { projectId = '' } = useParams()
  const { t, client } = useProjects()
  const query = useQuery({
    queryKey: ['project', userId, projectId],
    queryFn: ({ signal }) => client.getProject(projectId, signal),
    retry: false,
  })
  // The assistant opened here is about this project (ADR 0006, T4).
  useDeclareSubject(
    query.data
      ? {
          context: { kind: 'project', projectId: query.data.id },
          label: query.data.title,
        }
      : null,
  )
  return (
    <Stack
      component="main"
      spacing={4}
      sx={{ py: 2, overflowWrap: 'anywhere' }}
    >
      <Button
        component={Link}
        to="/projects"
        startIcon={<WorkshopIcon icon="previous" />}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('back')}
      </Button>
      <QueryState
        loading={query.isPending}
        loadingText={t('loading')}
        error={query.error}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <>
          <PageHeading
            title={query.data.title}
            summary={t('createdBy', { name: query.data.createdBy })}
          />
          {query.data.description && (
            <SurfacePanel>
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>
                {query.data.description}
              </Typography>
            </SurfacePanel>
          )}
          <PlanProposals
            key={`${userId}/${projectId}/proposals`}
            userId={userId}
            projectId={projectId}
          />
          <ProjectBoard
            key={`${userId}/${projectId}`}
            userId={userId}
            projectId={projectId}
          />
          <ProjectMaterials
            key={`${userId}/${projectId}/materials`}
            userId={userId}
            projectId={projectId}
            projectTitle={query.data.title}
          />
          <ProjectArtifacts
            key={`${userId}/${projectId}/files`}
            userId={userId}
            projectId={projectId}
          />
        </>
      )}
    </Stack>
  )
}
