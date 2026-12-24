import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { QueryState } from './components/ui'
import type { Learner } from './learning/queries'
import type { Navigate, Route } from './navigation'
import { CatalogScreen } from './screens/CatalogScreen'
import { CourseScreen } from './screens/CourseScreen'
import { HomeScreen } from './screens/HomeScreen'
import { InventoryItemScreen } from './screens/InventoryItemScreen'
import { InventoryScreen } from './screens/InventoryScreen'
import { LessonScreen } from './screens/LessonScreen'
import { ProjectScreen } from './screens/ProjectScreen'
import { ProjectsScreen } from './screens/ProjectsScreen'
import type { useProfile } from './session/useSession'

/** What every screen of the signed-in app may use. */
export interface RouteContext {
  server: string
  navigate: Navigate
  onSignOut: () => Promise<void>
  profile: ReturnType<typeof useProfile>
  /** The signed-in learner, once the profile is loaded. */
  learner: Learner | undefined
}

type LearnerContext = RouteContext & { learner: Learner }

interface RouteEntry<R extends Route> {
  /** Translation key of the page title. */
  title: string
  /** Stable key of the route, which gives each screen its own page. */
  key: (route: R) => string
  render: (route: R, context: RouteContext) => ReactNode
}

type RouteTable = {
  [N in Route['name']]: RouteEntry<Extract<Route, { name: N }>>
}

/** Loading or error of the profile, while a learner screen waits for it. */
function ProfileState({ profile }: { profile: RouteContext['profile'] }) {
  const { t } = useTranslation('mobile')
  return <QueryState query={profile} loadingText={t('loading')} />
}

/** Renders a screen of the learner once the profile is known. */
const withLearner =
  <R extends Route>(render: (route: R, context: LearnerContext) => ReactNode) =>
  (route: R, context: RouteContext) =>
    context.learner ? (
      render(route, { ...context, learner: context.learner })
    ) : (
      <ProfileState profile={context.profile} />
    )

/**
 * Screens of the signed-in app, by route name. A new screen adds its route
 * to `Route` and its entry here.
 */
export const routes: RouteTable = {
  home: {
    title: 'common:workshop',
    key: () => 'home',
    render: (_route, { server, navigate, onSignOut, profile, learner }) => (
      <HomeScreen
        server={server}
        profile={profile}
        learner={learner}
        navigate={navigate}
        onSignOut={onSignOut}
      />
    ),
  },
  catalog: {
    title: 'navigation:paths',
    key: () => 'catalog',
    render: withLearner((_route, { learner, profile, navigate }) => (
      <CatalogScreen
        learner={learner}
        learnerAge={profile.data?.age ?? null}
        navigate={navigate}
      />
    )),
  },
  course: {
    title: 'navigation:paths',
    key: ({ courseSlug }) => `course/${courseSlug}`,
    render: withLearner(({ courseSlug }, { learner, navigate }) => (
      <CourseScreen
        learner={learner}
        courseSlug={courseSlug}
        navigate={navigate}
      />
    )),
  },
  lesson: {
    title: 'navigation:paths',
    key: ({ courseSlug, moduleSlug, lessonSlug }) =>
      `lesson/${courseSlug}/${moduleSlug}/${lessonSlug}`,
    render: withLearner((route, { learner, navigate }) => (
      <LessonScreen learner={learner} slugs={route} navigate={navigate} />
    )),
  },
  projects: {
    title: 'projects:title',
    key: () => 'projects',
    render: withLearner((_route, { learner, navigate }) => (
      <ProjectsScreen learner={learner} navigate={navigate} />
    )),
  },
  project: {
    title: 'navigation:projects',
    key: ({ projectId }) => `project/${projectId}`,
    render: withLearner(({ projectId }, { learner, navigate }) => (
      <ProjectScreen
        learner={learner}
        projectId={projectId}
        navigate={navigate}
      />
    )),
  },
  inventory: {
    title: 'inventory:title',
    key: () => 'inventory',
    render: withLearner((_route, { learner, navigate }) => (
      <InventoryScreen learner={learner} navigate={navigate} />
    )),
  },
  inventoryItem: {
    title: 'inventory:title',
    key: ({ itemId }) => `inventory/${itemId}`,
    render: withLearner(({ itemId }, { learner, navigate }) => (
      <InventoryItemScreen
        learner={learner}
        itemId={itemId}
        navigate={navigate}
      />
    )),
  },
}

/** Entry of a route, typed for any route name. */
export function routeEntry<R extends Route>(route: R) {
  return routes[route.name] as unknown as RouteEntry<R>
}

/** Stable key of a route, to give each screen a fresh scroll position. */
export function routeKey(route: Route) {
  return routeEntry(route).key(route)
}
