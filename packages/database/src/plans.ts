import { createHash } from 'node:crypto'
import type { PrismaClient } from '../generated/prisma/client.js'
import type { TaskMode } from '@promethee/contracts'
import { profile } from './auth.js'
import { taskFields } from './projects.js'

/**
 * Plans proposed by the assistant (ADR 0006, T6): the proposals waiting
 * for a decision, and the decision itself, which creates the accepted
 * tasks in one transaction against the version of the board the plan was
 * proposed on.
 */

const day = 24 * 60 * 60 * 1000
/** A proposal still waiting after 30 days is purged, as a conversation. */
export const pendingProposalRetentionMs = 30 * day
/** A decided proposal is kept a year, as the journal (ADR 0006). */
export const decidedProposalRetentionMs = 365 * day

/**
 * Version of a board: a fingerprint of the ids and positions of its tasks.
 * It moves when a task is added, removed or moved in the plan, so a plan
 * proposed on an older board is refused (409); a change of status or of
 * assignee does not move it.
 */
export function boardVersion(
  tasks: readonly { id: string; position: number | null }[],
) {
  const entries = tasks
    .map(({ id, position }) => `${id}:${position ?? ''}`)
    .sort()
    .join(',')
  return createHash('sha256').update(entries).digest('hex').slice(0, 32)
}

/** A task the decision creates. */
export interface PlannedTask {
  id: string
  title: string
  description: string | null
  phase: string | null
  position: number
  lessonId: string | null
  mode: TaskMode
}

export function createPlansRepository(client: PrismaClient) {
  const proposalFields = {
    id: true,
    projectId: true,
    authorId: true,
    conversationId: true,
    boardVersion: true,
    steps: true,
    createdAt: true,
    status: true,
    author: { select: { ...profile } },
  } as const
  return {
    /** The tasks of a project, for its version and the next position. */
    board: (projectId: string) =>
      client.project.findUnique({
        where: { id: projectId },
        select: {
          id: true,
          tasks: { select: { id: true, position: true } },
        },
      }),
    /**
     * Stores a proposal, unless its author already has `limit` waiting in
     * the project: counted and written in one transaction.
     */
    create: (
      proposal: {
        id: string
        projectId: string
        authorId: string
        conversationId: string | null
        boardVersion: string
        steps: string
        now: Date
      },
      limit: number,
    ) =>
      client.$transaction(async (transaction) => {
        const waiting = await transaction.agentProposal.count({
          where: {
            projectId: proposal.projectId,
            authorId: proposal.authorId,
            status: 'PENDING',
          },
        })
        if (waiting >= limit) return { result: 'LIMIT' } as const
        await transaction.agentProposal.create({
          data: {
            id: proposal.id,
            projectId: proposal.projectId,
            authorId: proposal.authorId,
            conversationId: proposal.conversationId,
            boardVersion: proposal.boardVersion,
            steps: proposal.steps,
            createdAt: proposal.now,
          },
        })
        return { result: 'CREATED', id: proposal.id } as const
      }),
    /** The proposals waiting in a project, oldest first, with their author. */
    listPending: (projectId: string) =>
      client.agentProposal.findMany({
        where: { projectId, status: 'PENDING' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: proposalFields,
      }),
    /** A proposal of a project, waiting or decided. */
    find: (id: string, projectId: string) =>
      client.agentProposal.findFirst({
        where: { id, projectId },
        select: proposalFields,
      }),
    /**
     * Decides a proposal all at once: creates the tasks accepted, in the
     * order given, and closes it with the decision of each step. Refused
     * when it is no longer waiting (`CLOSED`) or when the board moved since
     * it was proposed (`CONFLICT`): then nothing is written.
     */
    decide: (decision: {
      id: string
      projectId: string
      tasks: readonly PlannedTask[]
      steps: string
      decidedById: string
      /** The guardian whose parent code proved the adult, for a child. */
      confirmedById: string | null
      now: Date
    }) =>
      client.$transaction(async (transaction) => {
        const proposal = await transaction.agentProposal.findFirst({
          where: {
            id: decision.id,
            projectId: decision.projectId,
            status: 'PENDING',
          },
          select: { boardVersion: true },
        })
        if (!proposal) return { result: 'CLOSED' } as const
        const tasks = await transaction.projectTask.findMany({
          where: { projectId: decision.projectId },
          select: { id: true, position: true },
        })
        // Refusing every step creates nothing: the board may have moved.
        if (
          decision.tasks.length > 0 &&
          boardVersion(tasks) !== proposal.boardVersion
        )
          return { result: 'CONFLICT' } as const
        const created = []
        for (const task of decision.tasks)
          created.push(
            await transaction.projectTask.create({
              data: { ...task, projectId: decision.projectId },
              select: taskFields,
            }),
          )
        await transaction.agentProposal.update({
          where: { id: decision.id },
          data: {
            status: 'DECIDED',
            steps: decision.steps,
            decidedAt: decision.now,
            decidedById: decision.decidedById,
            confirmedById: decision.confirmedById,
          },
        })
        return { result: 'DECIDED', created } as const
      }),
    /**
     * Daily purge: the proposals waiting for 30 days, and the decided or
     * cancelled ones older than a year.
     */
    purge: async (now: Date) => {
      const before = (age: number) => ({
        lte: new Date(now.getTime() - age),
      })
      const { count } = await client.agentProposal.deleteMany({
        where: {
          OR: [
            {
              status: 'PENDING',
              createdAt: before(pendingProposalRetentionMs),
            },
            {
              status: { in: ['DECIDED', 'CANCELLED'] },
              createdAt: before(decidedProposalRetentionMs),
            },
          ],
        },
      })
      return { proposals: count }
    },
  }
}

export type PlansRepository = ReturnType<typeof createPlansRepository>
