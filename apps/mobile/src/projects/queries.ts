import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@promethee/api-client'
import type { ProjectTask } from '@promethee/api-client'
import type { MobileClient } from '../api'
import type { Learner } from '../learning/queries'

type ProjectInput = Parameters<MobileClient['createProject']>[0]
type TaskInput = Parameters<MobileClient['createProjectTask']>[1]

/**
 * Queries of the workshop projects, with the keys of the site
 * (`apps/web/src/features/projects`). Projects are shared by the whole
 * workshop and change often: they are never kept fresh, so opening or
 * coming back to a screen, or to the app, reads them again.
 */
const shared = { refetchOnWindowFocus: true } as const
export const projectsKey = (userId: string) => ['projects', userId]
export const projectKey = (userId: string, projectId: string) => [
  'project',
  userId,
  projectId,
]
export const boardKey = (userId: string, projectId: string) => [
  'project-board',
  userId,
  projectId,
]

/** Another account saved the task first: its version is stale. */
export const isConflict = (error: unknown) =>
  error instanceof ApiError && error.code === 'CONFLICT'

export function useProjects({ client, userId }: Learner, page: number) {
  return useQuery({
    queryKey: [...projectsKey(userId), page],
    queryFn: ({ signal }) => client.listProjects(page, signal),
    ...shared,
  })
}

export function useProject({ client, userId }: Learner, projectId: string) {
  return useQuery({
    queryKey: projectKey(userId, projectId),
    queryFn: ({ signal }) => client.getProject(projectId, signal),
    ...shared,
  })
}

/** Creates a project, then keeps it for its page and reloads the list. */
export function useCreateProject({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ProjectInput) => client.createProject(payload),
    onSuccess(project) {
      queryClient.setQueryData(projectKey(userId, project.id), project)
      void queryClient.invalidateQueries({ queryKey: projectsKey(userId) })
    },
  })
}

/** Change of a task: its new column or its new assignee. */
export interface TaskChange {
  task: ProjectTask
  changes: Partial<Pick<ProjectTask, 'status' | 'assigneeId'>>
}

/**
 * The task board of a project, with the creation and the update of a task.
 * Each write reloads the board, and stays pending until it is reloaded.
 * An update sends the version read: a 409 means that another account
 * changed the task meanwhile, and the board is reloaded to show it.
 */
export function useProjectBoard(
  { client, userId }: Learner,
  projectId: string,
) {
  const queryClient = useQueryClient()
  const queryKey = boardKey(userId, projectId)
  const refresh = () => queryClient.invalidateQueries({ queryKey })
  const board = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.getProjectBoard(projectId, signal),
    ...shared,
  })
  const create = useMutation({
    mutationFn: (payload: TaskInput) =>
      client.createProjectTask(projectId, payload),
    onSuccess: refresh,
  })
  const update = useMutation({
    mutationFn: ({ task, changes }: TaskChange) =>
      client.updateProjectTask(projectId, task.id, {
        version: task.version,
        status: task.status,
        assigneeId: task.assigneeId,
        ...changes,
      }),
    onSuccess: refresh,
    async onError(error) {
      if (isConflict(error)) await refresh()
    },
  })
  return { board, create, update }
}
