import type {
  PlanHazard,
  ProjectInput,
  TaskInput,
  TaskMode,
  TaskUpdate,
} from '@promethee/contracts'
import { maxProjectArtifacts } from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'
import { artifactMetadata } from './artifacts.js'

const projectFields = {
  id: true,
  title: true,
  description: true,
  createdAt: true,
  createdBy: { select: { displayName: true } },
} as const

/** A task as the board and the decision on a plan give it (T6). */
export const taskFields = {
  id: true,
  title: true,
  status: true,
  version: true,
  assigneeId: true,
  description: true,
  phase: true,
  position: true,
  lessonId: true,
  mode: true,
  hazard: true,
} as const

const attachmentFields = {
  attachedAt: true,
  attachedBy: { select: { displayName: true } },
  artifact: { select: artifactMetadata },
} as const

export function createProjectsRepository(client: PrismaClient) {
  return {
    listArtifacts: (projectId: string) =>
      client.projectArtifact.findMany({
        where: { projectId },
        select: attachmentFields,
        orderBy: [{ attachedAt: 'asc' }, { artifactId: 'asc' }],
        take: maxProjectArtifacts,
      }),
    /** Idempotent: attaching a file twice keeps the first attachment. */
    async attachArtifact(
      projectId: string,
      artifactId: string,
      attachedById: string,
    ) {
      const existing = () =>
        client.projectArtifact.findUnique({
          where: { projectId_artifactId: { projectId, artifactId } },
          select: attachmentFields,
        })
      const [attached, project, artifact, count] = await Promise.all([
        existing(),
        client.project.findUnique({
          where: { id: projectId },
          select: { id: true },
        }),
        client.artifact.findUnique({
          where: { id: artifactId },
          select: { id: true },
        }),
        client.projectArtifact.count({ where: { projectId } }),
      ])
      if (attached) return { attachment: attached, created: false } as const
      if (!project || !artifact) return { reason: 'NOT_FOUND' } as const
      if (count >= maxProjectArtifacts) return { reason: 'LIMIT' } as const
      try {
        const attachment = await client.projectArtifact.create({
          data: { projectId, artifactId, attachedById },
          select: attachmentFields,
        })
        return { attachment, created: true } as const
      } catch (error) {
        // A concurrent request attached the same file first.
        const winner =
          error instanceof Error && 'code' in error && error.code === 'P2002'
            ? await existing()
            : null
        if (winner) return { attachment: winner, created: false } as const
        throw error
      }
    },
    detachArtifact: (projectId: string, artifactId: string) =>
      client.projectArtifact.deleteMany({ where: { projectId, artifactId } }),
    listTasks: (projectId: string) =>
      client.projectTask.findMany({
        where: { projectId },
        select: taskFields,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    listAssignees: () =>
      client.user.findMany({
        select: { id: true, displayName: true },
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      }),
    assigneeExists: (id: string) =>
      client.user.findUnique({ where: { id }, select: { id: true } }),
    /**
     * A task written by a person: its mode, and for an adult's the hazard
     * it names, are computed by the API (T6).
     */
    createTask: (
      projectId: string,
      input: TaskInput,
      {
        mode = 'WITH_ADULT',
        hazard = null,
      }: { mode?: TaskMode; hazard?: PlanHazard | null } = {},
    ) =>
      client.projectTask.create({
        data: { ...input, projectId, mode, hazard },
        select: taskFields,
      }),
    /** Role and birth month of the accounts `ids`, for their age (T6). */
    birthsOf: (ids: readonly string[]) =>
      ids.length === 0
        ? Promise.resolve([])
        : client.user.findMany({
            where: { id: { in: [...ids] } },
            select: { id: true, role: true, birthYear: true, birthMonth: true },
          }),
    /**
     * Changes a task at its version. `hazardFree` (a task given to a
     * child, T6) keeps a task that names a hazard from being changed.
     */
    async updateTask(
      projectId: string,
      id: string,
      { version, status, assigneeId }: TaskUpdate,
      { hazardFree = false }: { hazardFree?: boolean } = {},
    ) {
      const [task] = await client.projectTask.updateManyAndReturn({
        where: { projectId, id, version, ...(hazardFree && { hazard: null }) },
        data: { status, assigneeId, version: { increment: 1 } },
        select: taskFields,
      })
      if (task) return { task } as const
      const existing = await client.projectTask.findUnique({
        where: { id, projectId },
        select: { hazard: true },
      })
      if (!existing) return { reason: 'NOT_FOUND' } as const
      return hazardFree && existing.hazard
        ? ({ reason: 'HAZARD', hazard: existing.hazard } as const)
        : ({ reason: 'CONFLICT' } as const)
    },
    /**
     * The published lessons `ids` names, with their slugs and titles, and
     * which of them each learner of `learners` finished.
     */
    lessonsOf: (ids: readonly string[], learners: readonly string[]) =>
      ids.length === 0
        ? Promise.resolve([])
        : client.lesson.findMany({
            where: {
              id: { in: [...ids] },
              module: { course: { publishedAt: { lte: new Date() } } },
            },
            select: {
              id: true,
              slug: true,
              translations: { select: { locale: true, title: true } },
              module: {
                select: { slug: true, course: { select: { slug: true } } },
              },
              completions: {
                where: { userId: { in: [...learners] } },
                select: { userId: true },
              },
            },
          }),
    list: (skip: number, take: number) =>
      client.project.findMany({
        skip,
        take,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: projectFields,
      }),
    get: (id: string) =>
      client.project.findUnique({ where: { id }, select: projectFields }),
    create: (createdById: string, input: ProjectInput) =>
      client.project.create({
        data: { ...input, createdById },
        select: projectFields,
      }),
  }
}

export type ProjectsRepository = ReturnType<typeof createProjectsRepository>
