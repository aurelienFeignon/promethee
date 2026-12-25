import type { FastifyRequest } from 'fastify'
import { planHazardSchema } from '@promethee/contracts'
import type { Project, ProjectTask, TaskLesson } from '@promethee/contracts'
import type { ProjectsRepository } from '@promethee/database'
import { resolveLocale } from '@promethee/i18n/locales'
import { autonomyAllowed, birthOf } from '../auth/age.js'
import { selectText } from '../curriculum/read.js'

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
type LessonRecord = Awaited<ReturnType<ProjectsRepository['lessonsOf']>>[number]

/** Who reads a board: its « Apprendre d’abord » is told for this account. */
export interface BoardViewer {
  id: string
  locale: 'fr' | 'en'
}

/** The viewer of a request: its account and the language it reads. */
export const boardViewerOf = (
  request: FastifyRequest,
  profileOf: (request: FastifyRequest) => { id: string },
): BoardViewer => ({
  id: profileOf(request).id,
  locale: resolveLocale(request.headers['accept-language']),
})

/** A lesson linked to a step, as `learner` sees it: done or to learn first. */
export function toTaskLesson(
  lesson: LessonRecord,
  locale: 'fr' | 'en',
  learner: string,
): TaskLesson {
  return {
    courseSlug: lesson.module.course.slug,
    moduleSlug: lesson.module.slug,
    lessonSlug: lesson.slug,
    title: selectText(lesson.translations, locale).title,
    completed: lesson.completions.some(({ userId }) => userId === learner),
  }
}

/**
 * The children of `ids` under 9 or of unknown age (A3): a step or a task
 * that goes to them is always done with the adult (T6).
 */
export async function youngChildren(
  repository: Pick<ProjectsRepository, 'birthsOf'>,
  ids: readonly string[],
  now = new Date(),
) {
  const accounts = await repository.birthsOf([...new Set(ids)])
  return new Set(
    accounts
      .filter(
        (account) =>
          account.role === 'CHILD' && !autonomyAllowed(birthOf(account), now),
      )
      .map(({ id }) => id),
  )
}

/**
 * The tasks of a board as the API gives them (T6): a step of a plan keeps
 * its description, phase, position, mode and the lesson to learn first,
 * with whether the learner of the task finished it: the account it goes
 * to, or the viewer. A task for a child under 9 reads WITH_ADULT. In each
 * column, the steps of a plan follow their position; the tasks without
 * one keep their order of creation, after.
 */
export async function serializeTasks(
  repository: Pick<ProjectsRepository, 'lessonsOf' | 'birthsOf'>,
  tasks: readonly TaskRecord[],
  viewer: BoardViewer,
): Promise<ProjectTask[]> {
  const learnerOf = (task: TaskRecord) => task.assigneeId ?? viewer.id
  const learners = [...new Set(tasks.map(learnerOf))]
  const ids = [
    ...new Set(tasks.flatMap(({ lessonId }) => (lessonId ? [lessonId] : []))),
  ]
  const [lessons, young] = await Promise.all([
    repository
      .lessonsOf(ids, learners)
      .then((list) => new Map(list.map((lesson) => [lesson.id, lesson]))),
    youngChildren(repository, learners),
  ])
  const order = (task: TaskRecord) => task.position ?? Number.MAX_SAFE_INTEGER
  return [...tasks]
    .sort((first, second) => order(first) - order(second))
    .map(({ lessonId, hazard, ...task }) => {
      const lesson = lessonId ? lessons.get(lessonId) : undefined
      const learner = learnerOf({ ...task, lessonId, hazard })
      return {
        ...task,
        mode: young.has(learner) ? 'WITH_ADULT' : task.mode,
        hazard: planHazardSchema.safeParse(hazard).data ?? null,
        lesson: lesson ? toTaskLesson(lesson, viewer.locale, learner) : null,
      }
    })
}

/** The tasks of a project and the profiles they may go to, null without it. */
export async function readBoard(
  repository: Pick<
    ProjectsRepository,
    'get' | 'listTasks' | 'listAssignees' | 'lessonsOf' | 'birthsOf'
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
