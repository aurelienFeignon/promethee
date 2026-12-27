import { useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  errorCode,
  proposalDecision,
  proposalStaleCodes,
} from '@promethee/api-client'
import type { PlanProposal, ProjectTask } from '@promethee/api-client'
import { editCache, kept, reads } from '../cache'
import type { MobileClient } from '../api'
import { useExclusive } from '../exclusive'
import { foreground } from '../focus'
import type { Learner } from '../learning/queries'

type ProjectInput = Parameters<MobileClient['createProject']>[0]
type TaskInput = Parameters<MobileClient['createProjectTask']>[1]
type Board = Awaited<ReturnType<MobileClient['getProjectBoard']>>

/**
 * Queries of the workshop projects. Projects are shared by the whole
 * workshop and change often: they are never kept fresh, so opening or
 * coming back to a screen, or to the app, reads them again.
 */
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

export function useProjects({ client, userId }: Learner, page: number) {
  return useQuery({
    queryKey: [...projectsKey(userId), page],
    ...kept('projects.read'),
    queryFn: ({ signal }) => client.listProjects(page, signal),
    ...foreground,
  })
}

export function useProject({ client, userId }: Learner, projectId: string) {
  return useQuery({
    queryKey: projectKey(userId, projectId),
    ...kept('projects.read'),
    queryFn: ({ signal }) => client.getProject(projectId, signal),
    // A project just created is not read again as soon as it opens.
    staleTime: 5_000,
    ...foreground,
  })
}

/** Creates a project, then keeps it for its page and marks the list stale. */
export function useCreateProject({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: (payload: ProjectInput) => client.createProject(payload),
      onSuccess(project) {
        queryClient.setQueryData(projectKey(userId, project.id), project)
        // The new project opens: the list is read when shown again.
        void queryClient.invalidateQueries({
          queryKey: projectsKey(userId),
          refetchType: 'none',
        })
      },
    }),
  )
}

/** Change of a task: its new column or its new assignee. */
export interface TaskChange {
  task: ProjectTask
  changes: Partial<Pick<ProjectTask, 'status' | 'assigneeId'>>
}

/**
 * The task board of a project, with the creation and the update of a task.
 * The task returned by a write takes its place in the board, which the API
 * sorts by creation: a new task goes last. An update sends the version
 * read: a 409 means that another account changed the task meanwhile, and
 * the whole board is read again to show it.
 */
export function useProjectBoard(
  { client, userId }: Learner,
  projectId: string,
) {
  const queryClient = useQueryClient()
  const queryKey = boardKey(userId, projectId)
  const store = async (
    task: ProjectTask,
    place: (tasks: ProjectTask[]) => ProjectTask[],
  ) => {
    await editCache<Board>(
      queryClient,
      queryKey,
      (board) => board && { ...board, tasks: place(board.tasks) },
    )
  }
  const board = useQuery({
    queryKey,
    ...kept('projects.read'),
    queryFn: ({ signal }) => client.getProjectBoard(projectId, signal),
    ...foreground,
  })
  const create = useExclusive(
    useMutation({
      mutationFn: (payload: TaskInput) =>
        client.createProjectTask(projectId, payload),
      // Only the last write tells its outcome.
      onMutate(): void {
        update.reset()
      },
      onSuccess: (task) => store(task, (tasks) => [...tasks, task]),
    }),
  )
  const update = useExclusive(
    useMutation({
      mutationFn: ({ task, changes }: TaskChange) =>
        client.updateProjectTask(projectId, task.id, {
          version: task.version,
          status: task.status,
          assigneeId: task.assigneeId,
          ...changes,
        }),
      onMutate(): void {
        create.reset()
      },
      onSuccess: (saved) =>
        store(saved, (tasks) =>
          tasks.map((task) => (task.id === saved.id ? saved : task)),
        ),
      async onError(error) {
        if (errorCode(error) === 'CONFLICT')
          await queryClient.invalidateQueries({ queryKey })
      },
    }),
  )
  return { board, create, update }
}

export type ProjectBoardState = ReturnType<typeof useProjectBoard>

/** Prefix of the keys of the proposals: the assistant refreshes them all. */
export const planProposalsPrefix = ['plan-proposals']
export const planProposalsKey = (userId: string, projectId: string) => [
  ...planProposalsPrefix,
  userId,
  projectId,
]

/**
 * The card « À valider » of a project (ADR 0006, T6): the proposals of the
 * assistant waiting for the viewer. It needs the network: the proposals
 * are never kept on the phone, and are read again on coming back to the
 * app, as the board.
 */
export function usePlanProposals(
  { client, userId }: Learner,
  projectId: string,
) {
  return useQuery({
    queryKey: planProposalsKey(userId, projectId),
    ...reads('projects.read'),
    queryFn: ({ signal }) => client.listPlanProposals(projectId, signal),
    ...foreground,
  })
}

export type PlanProposalsQuery = ReturnType<typeof usePlanProposals>

/** The proposal decided and the steps ticked, accepted; the others refused. */
export interface ProposalChoice {
  proposal: PlanProposal
  accepted: ReadonlySet<string>
}

/**
 * The decision on a proposal, all at once. The API checks everything again
 * (ADR 0006, T6): a refusal that tells the card changed reads it again. A
 * decision taken reads the card and the board again before it resolves,
 * with the number of tasks created.
 *
 * The parent code is no variable of the mutation, so that it never enters
 * the cache of the queries: it waits in a ref for the one request that
 * sends it, as the session of the child's assistant (tranche M3).
 */
export function useProposalDecision(
  { client, userId }: Learner,
  projectId: string,
) {
  const queryClient = useQueryClient()
  const parentCode = useRef<string | undefined>(undefined)
  const proposals = planProposalsKey(userId, projectId)
  const decision = useExclusive(
    useMutation({
      mutationFn: async ({ proposal, accepted }: ProposalChoice) => {
        const code = parentCode.current ?? ''
        parentCode.current = undefined
        const { created } = await client.decidePlanProposal(
          projectId,
          proposal.id,
          proposalDecision(proposal, accepted, code),
        )
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: proposals }),
          queryClient.invalidateQueries({
            queryKey: boardKey(userId, projectId),
          }),
        ])
        return created.length
      },
      async onError(error) {
        if (proposalStaleCodes.has(errorCode(error)))
          await queryClient.invalidateQueries({ queryKey: proposals })
      },
    }),
  )
  /**
   * Sends the choice, with the parent code when one was typed. A tap that
   * `run` ignores, a decision under way, sets the code once more: cleared
   * again once settled, it never waits for a later request.
   */
  const decide = (
    choice: ProposalChoice,
    code: string,
    onSuccess: (added: number) => void,
  ) => {
    parentCode.current = code || undefined
    decision.run(choice, {
      onSuccess,
      onSettled: () => {
        parentCode.current = undefined
      },
    })
  }
  return { ...decision, decide }
}
