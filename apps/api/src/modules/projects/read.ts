import type { Project } from '@promethee/contracts'
import type { ProjectsRepository } from '@promethee/database'

type ProjectRecord = NonNullable<Awaited<ReturnType<ProjectsRepository['get']>>>

/** Projects of a page of the list, newest first. */
export const projectPageSize = 20

export function serializeProject({
  createdAt,
  createdBy,
  ...project
}: ProjectRecord): Project {
  return {
    ...project,
    createdAt: createdAt.toISOString(),
    createdBy: createdBy.displayName,
  }
}

/**
 * Reads of the workshop's projects, shared by the routes and the
 * assistant's tools: every signed-in profile with `projects.read` sees
 * every project of the household.
 */
export async function listProjects(
  repository: Pick<ProjectsRepository, 'list'>,
  page: number,
) {
  const records = await repository.list(
    (page - 1) * projectPageSize,
    projectPageSize + 1,
  )
  return {
    entries: records.slice(0, projectPageSize).map(serializeProject),
    hasMore: records.length > projectPageSize,
  }
}

export async function readProject(
  repository: Pick<ProjectsRepository, 'get'>,
  id: string,
): Promise<Project | null> {
  const project = await repository.get(id)
  return project && serializeProject(project)
}

/** The tasks of a project and the profiles they may go to, null without it. */
export async function readBoard(
  repository: Pick<ProjectsRepository, 'get' | 'listTasks' | 'listAssignees'>,
  id: string,
) {
  if (!(await repository.get(id))) return null
  const [tasks, assignees] = await Promise.all([
    repository.listTasks(id),
    repository.listAssignees(),
  ])
  return { tasks, assignees }
}
