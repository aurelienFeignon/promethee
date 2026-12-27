import { useCallback, useEffect, useState } from 'react'
import { BackHandler } from 'react-native'
import { circuitCheckPath, helpPaths } from '@promethee/api-client'
import { openPage } from './links'
import { routeKey } from './routes'

/** Slugs that name a published lesson. */
export interface LessonSlugs {
  courseSlug: string
  moduleSlug: string
  lessonSlug: string
}

/** Tabs of « Progrès », each with its own route as on the site. */
export type ProgressView = 'skills' | 'history'

/**
 * Screens of the signed-in app. The site's routes become a stack of these
 * states: no router, the history is the stack itself.
 */
export type Route =
  | { name: 'home' }
  | { name: 'catalog' }
  | { name: 'course'; courseSlug: string }
  | ({ name: 'lesson' } & LessonSlugs)
  | { name: 'projects' }
  | { name: 'project'; projectId: string }
  | { name: 'inventory' }
  | { name: 'inventoryItem'; itemId: string }
  | { name: 'progress'; view: ProgressView }
  | { name: 'library' }
  | { name: 'printSlip'; artifactId: string }
  | { name: 'circuit' }
  | { name: 'account' }
  | { name: 'family' }
  | { name: 'approvals' }
  | { name: 'oversight' }
  | { name: 'assistant' }
  | { name: 'emergency' }
  | { name: 'aiData' }

export type Navigate = (route: Route) => void

/** Route of a lesson, from its slugs only. */
export const lessonRoute = ({
  courseSlug,
  moduleSlug,
  lessonSlug,
}: LessonSlugs): Route => ({
  name: 'lesson',
  courseSlug,
  moduleSlug,
  lessonSlug,
})

/** A lesson page of the site (`lessonPath` of the contracts). */
const lessonPathPattern =
  /^\/paths\/([a-z0-9-]+)\/modules\/([a-z0-9-]+)\/lessons\/([a-z0-9-]+)$/

/** The id of a project or a file in a path: a UUID, nothing else. */
const uuid = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'

/** A project page of the site (`projectPath` of the client). */
const projectPathPattern = new RegExp(`^/projects/${uuid}$`, 'i')

/** The print slip of a library file on the site (`printSlipPath`). */
const printSlipPathPattern = new RegExp(`^/library/${uuid}/print$`, 'i')

/**
 * The screen of the app for a path of the site, or null: a lesson, a
 * project with its card « À valider », the print slip of a file, « Vérifier
 * mon schéma », and the two help pages beside a child's assistant, which
 * open in the app. The others, such as a 3D template, open on the site.
 */
export function routeOfPath(path: string): Route | null {
  if (path === helpPaths.emergency) return { name: 'emergency' }
  if (path === helpPaths.aiAndData) return { name: 'aiData' }
  if (path === circuitCheckPath) return { name: 'circuit' }
  const slip = printSlipPathPattern.exec(path)
  if (slip) return { name: 'printSlip', artifactId: slip[1]! }
  const project = projectPathPattern.exec(path)
  if (project) return { name: 'project', projectId: project[1]! }
  const lesson = lessonPathPattern.exec(path)
  return lesson
    ? lessonRoute({
        courseSlug: lesson[1]!,
        moduleSlug: lesson[2]!,
        lessonSlug: lesson[3]!,
      })
    : null
}

/**
 * Opens a path of the site or a link of an answer: on its screen when the
 * app has one (`routeOfPath`), else on the site, or in the browser for a
 * page outside the instance.
 */
export function openPath(
  href: string,
  { server, navigate }: { server: string; navigate: Navigate },
) {
  const route = routeOfPath(href)
  if (route) navigate(route)
  else openPage(href.startsWith('/') ? `${server}${href}` : href)
}

/**
 * Pushes a route. Opening home goes back to the root, and opening a route
 * already in the stack returns to it instead of piling up a loop.
 */
export function push(stack: Route[], route: Route): Route[] {
  if (route.name === 'home') return stack.slice(0, 1)
  const key = routeKey(route)
  const index = stack.findIndex((entry) => routeKey(entry) === key)
  return index >= 0 ? stack.slice(0, index + 1) : [...stack, route]
}

/** Removes the top route; home always stays. */
export function pop(stack: Route[]): Route[] {
  return stack.length > 1 ? stack.slice(0, -1) : stack
}

/**
 * Stack navigation of the signed-in app, from home. The Android back
 * button returns to the previous screen, then leaves the app from home.
 */
export function useNavigator() {
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }])
  const navigate = useCallback<Navigate>(
    (route) => setStack((current) => push(current, route)),
    [],
  )
  const back = useCallback(() => setStack(pop), [])
  const canGoBack = stack.length > 1
  useEffect(() => {
    if (!canGoBack) return
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        back()
        return true
      },
    )
    return () => subscription.remove()
  }, [canGoBack, back])
  return { route: stack.at(-1)!, navigate, back, canGoBack }
}
