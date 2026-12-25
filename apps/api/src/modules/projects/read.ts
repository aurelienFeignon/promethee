import type { Project, ProjectTask } from '@promethee/contracts'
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

type TaskRecord = Awaited<ReturnType<ProjectsRepository['listTasks']>>[number]

/** Who reads a board: its « Apprendre d’abord » is told for this account. */
export interface BoardViewer {
  id: string
  locale: 'fr' | 'en'
}

/**
 * The tasks of a board as the API gives them (T6): a step of a plan keeps
 * its description, phase, position, mode and the lesson to learn first,
 * with whether the learner of the task finished it: the account it goes
 * to, or the viewer. In each column, the steps of a plan follow their
 * position; the tasks without one keep their order of creation, after.
 */
export async function serializeTasks(
  repository: Pick<ProjectsRepository, 'lessonsOf'>,
  tasks: readonly TaskRecord[],
  viewer: BoardViewer,
): Promise<ProjectTask[]> {
  const learnerOf = (task: TaskRecord) => task.assigneeId ?? viewer.id
  const ids = [
    ...new Set(tasks.flatMap(({ lessonId }) => (lessonId ? [lessonId] : []))),
  ]
  const lessons = new Map(
    (await repository.lessonsOf(ids, [...new Set(tasks.map(learnerOf))])).map(
      (lesson) => [lesson.id, lesson],
    ),
  )
  const order = (task: TaskRecord) => task.position ?? Number.MAX_SAFE_INTEGER
  return [...tasks]
    .sort((first, second) => order(first) - order(second))
    .map(({ lessonId, ...task }) => {
      const lesson = lessonId ? lessons.get(lessonId) : undefined
      const title =
        lesson?.translations.find(({ locale }) => locale === viewer.locale) ??
        lesson?.translations[0]
      return {
        ...task,
        lesson:
          lesson && title
            ? {
                courseSlug: lesson.module.course.slug,
                moduleSlug: lesson.module.slug,
                lessonSlug: lesson.slug,
                title: title.title,
                completed: lesson.completions.some(
                  ({ userId }) => userId === learnerOf({ ...task, lessonId }),
                ),
              }
            : null,
      }
    })
}

/** The tasks of a project and the profiles they may go to, null without it. */
export async function readBoard(
  repository: Pick<
    ProjectsRepository,
    'get' | 'listTasks' | 'listAssignees' | 'lessonsOf'
  >,
  id: string,
  viewer: BoardViewer,
) {
  if (!(await repository.get(id))) return null
  const [tasks, assignees] = await Promise.all([
    repository.listTasks(id),
    repository.listAssignees(),
  ])
  return { tasks: await serializeTasks(repository, tasks, viewer), assignees }
}
