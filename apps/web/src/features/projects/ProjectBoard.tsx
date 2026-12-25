import { useEffect, useId, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Link as MuiLink,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ApiError, createApiClient, taskStatuses } from '@promethee/api-client'
import type { ProjectTask, TaskLesson, TaskMode } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { NativeSelectField } from '../../components/NativeSelectField'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { raisedSx } from '../../theme'
import { lessonPath } from '../curriculum/lessonPath'

const isConflict = (error: unknown) =>
  error instanceof ApiError && error.code === 'CONFLICT'

/** Key of the board of a project: a decision on a plan refreshes it. */
export const projectBoardKey = (userId: string, projectId: string) => [
  'project-board',
  userId,
  projectId,
]

type Assignee = { id: string; displayName: string }
type Draft = Pick<ProjectTask, 'status' | 'assigneeId' | 'version'>

function AssigneeField({
  assignees,
  value,
  onChange,
  disabled,
}: {
  assignees: Assignee[]
  value: string | null
  onChange: (value: string | null) => void
  disabled: boolean
}) {
  const { t } = useTranslation('projects')
  const id = useId()
  return (
    <NativeSelectField
      id={id}
      label={t('assignee')}
      value={value ?? ''}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">{t('unassigned')}</option>
      {assignees.map((person) => (
        <option key={person.id} value={person.id}>
          {person.displayName}
        </option>
      ))}
    </NativeSelectField>
  )
}

/**
 * The mode of a step, computed by the API (ADR 0006, T6): always written,
 * the colour only reinforces it. « Je fais seul » stays neutral: it is no
 * validation.
 */
export function TaskModeChip({ mode }: { mode: TaskMode }) {
  const { t } = useTranslation('projects')
  return (
    <Chip
      size="small"
      variant="outlined"
      color={mode === 'SOLO' ? 'default' : 'warning'}
      icon={<WorkshopIcon icon={mode === 'SOLO' ? 'flag' : 'warning'} />}
      label={t(`mode_${mode}`)}
      sx={{ alignSelf: 'flex-start' }}
    />
  )
}

/**
 * The stop rule of a step (T6): with the adult and without a lesson to
 * tell it, the adult checks first and again before starting over; alone,
 * the child stops at any sign and calls its adult.
 */
export function TaskStopRule({
  step,
}: {
  step: Pick<ProjectTask, 'mode' | 'lesson'>
}) {
  const { t } = useTranslation('projects')
  if (step.mode === 'SOLO')
    return <Alert severity="info">{t('taskStopRuleSolo')}</Alert>
  if (step.mode !== 'WITH_ADULT' || step.lesson) return null
  return <Alert severity="info">{t('taskStopRule')}</Alert>
}

/** The lesson linked to a step: « Apprendre d’abord » until it is done. */
export function TaskLessonLink({ lesson }: { lesson: TaskLesson }) {
  const { t } = useTranslation('projects')
  return (
    <MuiLink
      component={Link}
      to={lessonPath(lesson.courseSlug, lesson.moduleSlug, lesson.lessonSlug)}
      sx={{ alignSelf: 'flex-start', fontWeight: lesson.completed ? 400 : 700 }}
    >
      {t(lesson.completed ? 'lessonDone' : 'learnFirst', {
        title: lesson.title,
      })}
    </MuiLink>
  )
}

function TaskCard({
  task,
  assignees,
  draft,
  setDraft,
  update,
  saved,
  conflict,
  onConflict,
}: {
  task: ProjectTask
  assignees: Assignee[]
  draft: Draft | undefined
  setDraft: (draft: Draft) => void
  update: (id: string, changes: Draft) => Promise<ProjectTask>
  /** The board is still refreshing after this card's last save. */
  saved: boolean
  conflict: boolean
  onConflict: (id: string) => Promise<void>
}) {
  const { t } = useTranslation(['projects', 'errors'])
  const id = useId()
  const current = draft ?? {
    status: task.status,
    assigneeId: task.assigneeId,
    version: task.version,
  }
  const saving = useMutation({
    mutationFn: (value: Draft) => update(task.id, value),
    async onError(error) {
      if (isConflict(error)) await onConflict(task.id)
    },
  })
  // A save that moves the card remounts it: the board tells the new card.
  const busy = saving.isPending || saved
  const modified =
    current.status !== task.status || current.assigneeId !== task.assigneeId
  // The draft is kept: the 409 answer still protects the newer version.
  const stale = draft !== undefined && draft.version !== task.version && !busy
  return (
    <SurfacePanel labelId={id}>
      <Stack
        spacing={3}
        component="form"
        onSubmit={(event) => {
          event.preventDefault()
          if (modified && !busy) saving.mutate(current)
        }}
      >
        <Typography
          id={id}
          component="h4"
          variant="h6"
          sx={{ overflowWrap: 'anywhere' }}
        >
          {task.title}
        </Typography>
        {(task.mode || task.phase) && (
          <Stack
            direction="row"
            spacing={2}
            useFlexGap
            sx={{ flexWrap: 'wrap', alignItems: 'center' }}
          >
            {task.mode && <TaskModeChip mode={task.mode} />}
            {task.phase && (
              <Typography variant="body2" color="text.secondary">
                {t('taskPhase', { phase: task.phase })}
              </Typography>
            )}
          </Stack>
        )}
        {task.description && (
          <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
            {task.description}
          </Typography>
        )}
        {task.hazard && (
          <Alert severity="warning">{t(`taskHazard_${task.hazard}`)}</Alert>
        )}
        <TaskStopRule step={task} />
        {task.lesson && <TaskLessonLink lesson={task.lesson} />}
        <NativeSelectField
          id={`${id}-status`}
          label={t('taskStatus')}
          value={current.status}
          disabled={busy}
          onChange={(event) => {
            const status = taskStatuses.find(
              (value) => value === event.target.value,
            )
            if (status) setDraft({ ...current, status })
          }}
        >
          {taskStatuses.map((status) => (
            <option key={status} value={status}>
              {t(status)}
            </option>
          ))}
        </NativeSelectField>
        <AssigneeField
          value={current.assigneeId}
          assignees={assignees}
          disabled={busy}
          onChange={(assigneeId) => setDraft({ ...current, assigneeId })}
        />
        {stale && <Alert severity="info">{t('staleDraft')}</Alert>}
        {conflict && <Alert severity="warning">{t('errors:CONFLICT')}</Alert>}
        <QueryState
          loading={false}
          loadingText=""
          error={isConflict(saving.error) ? null : saving.error}
          fetching={busy}
          retry={() => {
            if (saving.variables) saving.mutate(saving.variables)
          }}
        />
        <Button
          type="submit"
          disabled={busy || !modified}
          sx={{ alignSelf: 'flex-start' }}
        >
          {t(busy ? 'savingTask' : 'saveTask')}
        </Button>
      </Stack>
    </SurfacePanel>
  )
}

export function ProjectBoard({
  userId,
  projectId,
}: {
  userId: string
  projectId: string
}) {
  const { t, i18n } = useTranslation('projects')
  const queryClient = useQueryClient()
  const formTitleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [notice, setNotice] = useState(false)
  // The board keeps the conflict: a refresh may move the card to another
  // column, which remounts it and drops its own mutation state.
  const [conflictId, setConflictId] = useState<string | null>(null)
  // Unsaved changes by task, kept here for the same reason: a change made by
  // another account may move the card while it is being edited.
  const [drafts, setDrafts] = useState<Partial<Record<string, Draft>>>({})
  const [savedId, setSavedId] = useState<string | null>(null)
  const setDraft = (id: string, draft: Draft | null) =>
    setDrafts((current) => {
      const next = { ...current }
      if (draft) next[id] = draft
      else delete next[id]
      return next
    })
  const [title, setTitle] = useState('')
  const [assigneeId, setAssigneeId] = useState<string | null>(null)
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const key = projectBoardKey(userId, projectId)
  const board = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => client.getProjectBoard(projectId, signal),
    retry: false,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })
  // Drafts of tasks that left the board are dropped.
  useEffect(() => {
    if (!board.data) return
    const ids = new Set(board.data.tasks.map((task) => task.id))
    setDrafts((current) =>
      Object.keys(current).every((id) => ids.has(id))
        ? current
        : Object.fromEntries(
            Object.entries(current).filter(([id]) => ids.has(id)),
          ),
    )
  }, [board.data])
  const create = useMutation({
    mutationFn: () =>
      client.createProjectTask(projectId, { title, assigneeId }),
    async onSuccess() {
      setTitle('')
      setAssigneeId(null)
      setNotice(true)
      await refresh()
    },
  })
  const statusOf = (id: string) =>
    queryClient
      .getQueryData<typeof board.data>(key)
      ?.tasks.find((task) => task.id === id)?.status
  async function onConflict(id: string) {
    setDraft(id, null)
    setConflictId(id)
    const before = statusOf(id)
    await refresh()
    if (statusOf(id) !== before) heading.current?.focus()
  }
  async function update(id: string, changes: Draft) {
    setConflictId((current) => (current === id ? null : current))
    const moved = statusOf(id) !== changes.status
    const result = await client.updateProjectTask(projectId, id, changes)
    // The draft follows the saved version until the board shows it.
    const saved = { ...changes, version: result.version }
    setDraft(id, saved)
    setSavedId(id)
    setNotice(true)
    if (moved) heading.current?.focus()
    try {
      await refresh()
    } finally {
      setSavedId((current) => (current === id ? null : current))
      // A change made meanwhile is a new draft and stays.
      setDrafts((current) => {
        if (current[id] !== saved) return current
        const next = { ...current }
        delete next[id]
        return next
      })
    }
    return result
  }

  return (
    <Stack component="section" spacing={4} aria-labelledby={formTitleId}>
      <Typography
        id={formTitleId}
        ref={heading}
        tabIndex={-1}
        component="h2"
        variant="h5"
      >
        {t('tasks')}
      </Typography>
      <QueryState
        loading={board.isPending}
        loadingText={t('loadingTasks')}
        error={board.error}
        fetching={board.isFetching}
        retry={() => void board.refetch()}
      />
      {notice && (
        <Alert severity="success" role="status">
          {t('taskSaved')}
        </Alert>
      )}
      {board.data && (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 3,
              gridTemplateColumns: { lg: 'repeat(3, minmax(0, 1fr))' },
            }}
          >
            {taskStatuses.map((status) => {
              const tasks = board.data.tasks.filter(
                (task) => task.status === status,
              )
              return (
                <Stack
                  component="section"
                  aria-label={t(status)}
                  key={status}
                  spacing={3}
                  sx={{ ...raisedSx, p: 3 }}
                >
                  <Typography component="h3" variant="subtitle1">
                    {t(status)}
                  </Typography>
                  {tasks.length === 0 && (
                    <Typography color="text.secondary">
                      {t('emptyColumn')}
                    </Typography>
                  )}
                  {tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      assignees={board.data.assignees}
                      draft={drafts[task.id]}
                      setDraft={(draft) => setDraft(task.id, draft)}
                      update={update}
                      saved={savedId === task.id}
                      conflict={conflictId === task.id}
                      onConflict={onConflict}
                    />
                  ))}
                </Stack>
              )
            })}
          </Box>
          <SurfacePanel>
            <Stack
              component="form"
              spacing={3}
              onSubmit={(event) => {
                event.preventDefault()
                if (title.trim() && !create.isPending) {
                  setNotice(false)
                  create.mutate()
                }
              }}
            >
              <Typography component="h3" variant="h6">
                {t('newTask')}
              </Typography>
              <TextField
                id={`${formTitleId}-title`}
                label={t('taskTitle')}
                value={title}
                required
                disabled={create.isPending}
                onChange={(event) => setTitle(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 100 } }}
              />
              <AssigneeField
                assignees={board.data.assignees}
                value={assigneeId}
                onChange={setAssigneeId}
                disabled={create.isPending}
              />
              <QueryState
                loading={false}
                loadingText=""
                error={create.error}
                fetching={create.isPending}
                retry={() => {
                  if (title.trim()) create.mutate()
                }}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={!title.trim() || create.isPending}
                sx={{ alignSelf: 'flex-start' }}
              >
                {t(create.isPending ? 'addingTask' : 'addTask')}
              </Button>
            </Stack>
          </SurfacePanel>
        </>
      )}
    </Stack>
  )
}
