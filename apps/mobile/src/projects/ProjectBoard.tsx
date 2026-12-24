import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { taskStatuses } from '@promethee/api-client'
import type { ProjectTask } from '@promethee/api-client'
import {
  Body,
  Button,
  Choice,
  Field,
  Message,
  MetaLabel,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
} from '../components/ui'
import type { Learner } from '../learning/queries'
import { radius, space, usePalette } from '../theme'
import { isConflict, useProjectBoard } from './queries'
import type { TaskChange } from './queries'

type Assignee = { id: string; displayName: string }

/**
 * Task board of a project, read column by column. Without drag and drop on
 * the phone, each card has a button towards each other column, and its
 * assignee is chosen in a list. One write at a time: the cards wait while
 * a change is saved and the board reloaded.
 */
export function ProjectBoard({
  learner,
  projectId,
}: {
  learner: Learner
  projectId: string
}) {
  const { t } = useTranslation('projects')
  const { board, create, update } = useProjectBoard(learner, projectId)
  const [notice, setNotice] = useState(false)
  // Kept on the board: moving a card remounts it in another column.
  const [editing, setEditing] = useState<string | null>(null)
  // Set before the next render: a second tap would send the same version.
  const writing = useRef(false)
  const change = (value: TaskChange) => {
    if (writing.current) return
    writing.current = true
    setNotice(false)
    update.mutate(value, {
      onSuccess: () => setNotice(true),
      onSettled: () => (writing.current = false),
    })
  }
  const failed = update.isError ? update.variables?.task.id : undefined
  return (
    <>
      <SectionTitle>{t('tasks')}</SectionTitle>
      <QueryState query={board} loadingText={t('loadingTasks')} />
      {notice && <Message tone="success">{t('taskSaved')}</Message>}
      {board.data &&
        taskStatuses.map((status) => {
          const tasks = board.data.tasks.filter(
            (task) => task.status === status,
          )
          return (
            <Panel key={status}>
              <SectionTitle
                tone="secondary"
                aside={<MetaLabel>{tasks.length}</MetaLabel>}
              >
                {t(status)}
              </SectionTitle>
              {tasks.length === 0 && <Body muted>{t('emptyColumn')}</Body>}
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  assignees={board.data.assignees}
                  busy={update.isPending}
                  editing={editing === task.id}
                  onEdit={(open) => setEditing(open ? task.id : null)}
                  onChange={(changes) => change({ task, changes })}
                  error={failed === task.id ? update.error : null}
                />
              ))}
            </Panel>
          )
        })}
      {board.data && (
        <NewTaskForm
          assignees={board.data.assignees}
          creation={create}
          onCreated={() => setNotice(true)}
          onStart={() => setNotice(false)}
        />
      )}
    </>
  )
}

function TaskCard({
  task,
  assignees,
  busy,
  editing,
  onEdit,
  onChange,
  error,
}: {
  task: ProjectTask
  assignees: Assignee[]
  busy: boolean
  editing: boolean
  onEdit: (open: boolean) => void
  onChange: (changes: TaskChange['changes']) => void
  error: unknown
}) {
  const { t } = useTranslation(['projects', 'common', 'errors'])
  const palette = usePalette()
  const assignee = assignees.find(({ id }) => id === task.assigneeId)
  return (
    <View
      style={{
        gap: space(3),
        padding: space(3),
        borderWidth: 1,
        borderRadius: radius.inset,
        borderColor: palette.outline,
        backgroundColor: palette.raised,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ color: palette.text, fontSize: 18, fontWeight: '700' }}
      >
        {task.title}
      </Text>
      <Body muted>
        {t('assignee')} · {assignee?.displayName ?? t('unassigned')}
      </Body>
      {taskStatuses
        .filter((status) => status !== task.status)
        .map((status) => {
          const label = t('moveTo', { column: t(status) })
          return (
            <Button
              key={status}
              variant="outlined"
              label={label}
              accessibilityLabel={`${label} · ${task.title}`}
              disabled={busy}
              onPress={() => onChange({ status })}
            />
          )
        })}
      <Button
        variant="text"
        label={t(editing ? 'common:close' : 'common:edit')}
        accessibilityLabel={`${t(editing ? 'common:close' : 'common:edit')} · ${task.title}`}
        onPress={() => onEdit(!editing)}
      />
      {editing && (
        <AssigneeChoices
          assignees={assignees}
          value={task.assigneeId}
          disabled={busy}
          onChange={(assigneeId) => onChange({ assigneeId })}
        />
      )}
      {isConflict(error) ? (
        <Message tone="warning">{t('errors:CONFLICT')}</Message>
      ) : (
        error != null && <RequestError error={error} />
      )}
    </View>
  )
}

/** The accounts a task may be given to, and « Sans attribution ». */
function AssigneeChoices({
  assignees,
  value,
  disabled,
  onChange,
}: {
  assignees: Assignee[]
  value: string | null
  disabled: boolean
  onChange: (value: string | null) => void
}) {
  const { t } = useTranslation('projects')
  const options = [
    { id: null, label: t('unassigned'), badge: '–' },
    ...assignees.map(({ id, displayName }) => ({
      id,
      label: displayName,
      badge: displayName.charAt(0).toUpperCase(),
    })),
  ]
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('assignee')}
      style={{ gap: space(2) }}
    >
      <Body>{t('assignee')}</Body>
      {options.map((option) => (
        <Choice
          key={option.id ?? 'none'}
          label={option.label}
          badge={option.badge}
          checked={option.id === value}
          disabled={disabled}
          onPress={() => {
            if (option.id !== value) onChange(option.id)
          }}
        />
      ))}
    </View>
  )
}

/** Name and assignee of a new task, added to « À faire » by the API. */
function NewTaskForm({
  assignees,
  creation,
  onStart,
  onCreated,
}: {
  assignees: Assignee[]
  creation: ReturnType<typeof useProjectBoard>['create']
  onStart: () => void
  onCreated: () => void
}) {
  const { t } = useTranslation('projects')
  const [title, setTitle] = useState('')
  const [assigneeId, setAssigneeId] = useState<string | null>(null)
  // Set before the next render: a second tap would add the task twice.
  const sending = useRef(false)
  const ready = title.trim() !== '' && !creation.isPending
  function submit() {
    if (!ready || sending.current) return
    sending.current = true
    onStart()
    creation.mutate(
      { title, assigneeId },
      {
        onSuccess() {
          setTitle('')
          setAssigneeId(null)
          onCreated()
        },
        onSettled: () => (sending.current = false),
      },
    )
  }
  return (
    <Panel>
      <SectionTitle>{t('newTask')}</SectionTitle>
      <Field
        label={t('taskTitle')}
        value={title}
        maxLength={100}
        editable={!creation.isPending}
        onChangeText={setTitle}
        onSubmitEditing={submit}
      />
      <AssigneeChoices
        assignees={assignees}
        value={assigneeId}
        disabled={creation.isPending}
        onChange={setAssigneeId}
      />
      {creation.isError && <RequestError error={creation.error} />}
      <Button
        label={t(creation.isPending ? 'addingTask' : 'addTask')}
        disabled={!ready}
        onPress={submit}
      />
    </Panel>
  )
}
