import { ScrollView, View } from 'react-native'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native'
import { focusManager } from '@tanstack/react-query'
import { App } from './App'
import {
  apiError,
  info,
  mockApi,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
  homeReads,
} from './test/api'
import type { Sent } from './test/api'
import { appState, pullControl, pullToRefresh } from './test/screen'
import { id, itAcrossScreens } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

afterEach(() => jest.restoreAllMocks())

const admin = { id: id(90), displayName: 'Papa' }
const assignees = [{ id: profile.id, displayName: profile.displayName }, admin]
const robot = {
  id: id(1),
  title: 'Construire notre robot',
  description: 'Un robot qui suit une ligne.',
  createdAt: '2026-12-20T10:00:00.000Z',
  createdBy: 'Papa',
}
const shelf = {
  id: id(2),
  title: 'Étagère',
  description: '',
  createdAt: '2026-12-21T10:00:00.000Z',
  createdBy: 'Louve',
}
const projectPath = `/projects/${robot.id}`
const tasksPath = `${projectPath}/tasks`

type Task = {
  id: string
  title: string
  status: 'TODO' | 'IN_PROGRESS' | 'DONE'
  assigneeId: string | null
  version: number
}

/** A server keeping the projects and the board of the robot. */
function projectServer(overrides: Record<string, unknown> = {}) {
  const state = {
    projects: [robot, shelf],
    tasks: [
      {
        id: id(10),
        title: 'Dessiner le châssis',
        status: 'TODO',
        assigneeId: null,
        version: 1,
      },
      {
        id: id(11),
        title: 'Imprimer les roues',
        status: 'DONE',
        assigneeId: admin.id,
        version: 3,
      },
    ] as Task[],
  }
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    'GET /me/resume': resume,
    'GET /projects': ({ url }: Sent) => {
      const page = Number(new URL(url).searchParams.get('page'))
      return {
        body: {
          entries: page === 1 ? state.projects : [],
          hasMore: page === 1 && state.projects.length > 1,
        },
      }
    },
    'POST /projects': ({ body }: Sent) => {
      const created = {
        ...(body as { title: string; description: string }),
        id: id(3),
        createdAt: '2026-12-24T10:00:00.000Z',
        createdBy: 'Louve',
      }
      state.projects = [created, ...state.projects]
      return { status: 201, body: created }
    },
    [`GET ${projectPath}`]: { body: robot },
    [`GET /projects/${id(3)}`]: () => ({ body: state.projects[0] }),
    [`GET /projects/${id(3)}/tasks`]: { body: { tasks: [], assignees } },
    [`GET /projects/${id(3)}/materials`]: { body: { entries: [] } },
    [`GET /projects/${id(3)}/proposals`]: { body: { proposals: [] } },
    [`GET ${projectPath}/materials`]: { body: { entries: [] } },
    [`GET ${projectPath}/proposals`]: { body: { proposals: [] } },
    [`GET ${tasksPath}`]: () => ({ body: { tasks: state.tasks, assignees } }),
    [`POST ${tasksPath}`]: ({ body }: Sent) => {
      const task = {
        ...(body as { title: string; assigneeId: string | null }),
        id: id(12),
        status: 'TODO' as const,
        version: 1,
      }
      state.tasks = [...state.tasks, task]
      return { status: 201, body: task }
    },
    [`PATCH ${tasksPath}/${id(10)}`]: ({ body }: Sent) => {
      const change = body as Omit<Task, 'id' | 'title'>
      const task = state.tasks[0]!
      if (change.version !== task.version) return apiError('CONFLICT', 409)
      Object.assign(task, change, { version: task.version + 1 })
      return { body: task }
    },
    ...overrides,
  } as Parameters<typeof mockApi>[0])
  return { calls, state }
}

async function openProjects() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(await screen.findByRole('button', { name: 'Projets' }))
  expect(
    await screen.findByRole('header', { name: 'Construire notre robot' }),
  ).toBeOnTheScreen()
}

async function openRobot() {
  await openProjects()
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Voir le projet · Construire notre robot',
    }),
  )
  expect(
    await screen.findByRole('header', { name: 'Dessiner le châssis' }),
  ).toBeOnTheScreen()
}

/** Card of a task: the column panel holding its header. */
function card(title: string) {
  let node = screen.getByRole('header', { name: title }).parent
  const toggle = new RegExp(`^(Modifier|Fermer) · ${title}$`)
  while (node && !within(node).queryByRole('button', { name: toggle }))
    node = node.parent
  return within(node!)
}

/**
 * Every test walks from home to the projects, often to a project: several
 * screens, each waiting up to 5 s.
 */

itAcrossScreens(
  'lists the shared projects page by page and comes back to fresh data',
  async () => {
    const { calls, state } = projectServer()
    await openProjects()
    expect(
      screen.getByRole('header', { name: 'Nos projets' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('Créé par Papa')).toBeOnTheScreen()
    expect(screen.getByText('Créé par Louve')).toBeOnTheScreen()
    expect(screen.getByText('Page 1')).toBeOnTheScreen()
    expect(
      screen.getByRole('button', { name: 'Page précédente' }),
    ).toBeDisabled()

    await fireEvent.press(screen.getByRole('button', { name: 'Page suivante' }))
    expect(
      await screen.findByText('Aucun projet pour le moment.'),
    ).toBeOnTheScreen()
    expect(screen.getByText('Page 2')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Page suivante' })).toBeDisabled()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Page précédente' }),
    )
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Voir le projet · Construire notre robot',
      }),
    )

    // The project: author, description, then its board column by column.
    expect(
      await screen.findByRole('header', { name: 'Dessiner le châssis' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('Un robot qui suit une ligne.')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'À faire' })).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'En cours' })).toBeOnTheScreen()
    expect(screen.getByText('Aucune tâche.')).toBeOnTheScreen()
    expect(
      card('Imprimer les roues').getByText('Attribuée à · Papa'),
    ).toBeOnTheScreen()
    expect(
      card('Dessiner le châssis').getByText('Attribuée à · Sans attribution'),
    ).toBeOnTheScreen()

    // Coming back reads the list again: another account added a project.
    state.projects = [
      ...state.projects,
      { ...shelf, id: id(4), title: 'Lampe' },
    ]
    await fireEvent.press(
      screen.getByRole('button', { name: 'Tous les projets' }),
    )
    expect(
      await screen.findByRole('header', { name: 'Lampe' }),
    ).toBeOnTheScreen()
    expect(
      calls.filter(
        ({ method, url }) =>
          method === 'GET' && url.endsWith('/projects?page=1'),
      ),
    ).toHaveLength(3)
  },
)

itAcrossScreens('checks the name of a new project, then opens it', async () => {
  const { calls } = projectServer()
  jest
    .spyOn(ScrollView.prototype as never, 'getInnerViewRef' as never)
    .mockReturnValue({} as never)
  const scrollTo = jest
    .spyOn(ScrollView.prototype as never, 'scrollTo' as never)
    .mockImplementation((() => {}) as never)
  jest
    .spyOn(View.prototype as never, 'measureLayout' as never)
    .mockImplementation(((
      _relative: unknown,
      onSuccess: (x: number, y: number) => void,
    ) => onSuccess(0, 800)) as never)
  await openProjects()

  // The action at the top leads to the form.
  const [action] = screen.getAllByRole('button', { name: 'Nouveau projet' })
  await fireEvent.press(action!)
  expect(scrollTo).toHaveBeenCalledWith({ y: 784 })

  const create = screen.getByRole('button', { name: 'Créer le projet' })
  await fireEvent.changeText(screen.getByLabelText('Nom du projet'), '   ')
  await fireEvent.press(create)
  expect(screen.getByText('Saisis un nom pour ce projet.')).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', '/projects')).toHaveLength(0)

  await fireEvent.changeText(
    screen.getByLabelText('Nom du projet'),
    'Mangeoire',
  )
  expect(screen.queryByText('Saisis un nom pour ce projet.')).toBeNull()
  expect(screen.getByLabelText('Nom du projet').props.maxLength).toBe(100)
  expect(screen.getByLabelText('Description').props.maxLength).toBe(2000)
  await fireEvent.changeText(
    screen.getByLabelText('Description'),
    'Pour les mésanges.',
  )
  const listReads = sentTo(calls, 'GET', '/projects').length
  await fireEvent.press(create)

  expect(
    await screen.findByRole('header', { name: 'Mangeoire' }),
  ).toBeOnTheScreen()
  expect(screen.getByText('Pour les mésanges.')).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', '/projects')[0]!.body).toEqual({
    title: 'Mangeoire',
    description: 'Pour les mésanges.',
  })
  await waitFor(() =>
    expect(screen.getAllByText('Aucune tâche.')).toHaveLength(3),
  )
  // The new project opens as received, and the list waits to be shown.
  expect(sentTo(calls, 'GET', `/projects/${id(3)}`)).toHaveLength(0)
  expect(sentTo(calls, 'GET', '/projects')).toHaveLength(listReads)
})

itAcrossScreens('shows why a project cannot be created', async () => {
  projectServer({
    'POST /projects': apiError('VALIDATION_ERROR', 400),
  })
  await openProjects()
  await fireEvent.changeText(screen.getByLabelText('Nom du projet'), 'Robot')
  await fireEvent.press(screen.getByRole('button', { name: 'Créer le projet' }))
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  expect(screen.getByRole('header', { name: 'Nos projets' })).toBeOnTheScreen()
})

itAcrossScreens(
  'moves a card to another column and changes its assignee',
  async () => {
    const { calls } = projectServer()
    await openRobot()
    const patches = () => sentTo(calls, 'PATCH', `${tasksPath}/${id(10)}`)
    const boardReads = sentTo(calls, 'GET', tasksPath).length

    // Each other column has its button; the card's own column has none.
    const draw = card('Dessiner le châssis')
    expect(
      draw.queryByRole('button', { name: /Déplacer vers « À faire »/ }),
    ).toBeNull()
    await fireEvent.press(
      draw.getByRole('button', {
        name: 'Déplacer vers « En cours » · Dessiner le châssis',
      }),
    )
    expect(await screen.findByText('Tâche enregistrée.')).toBeOnTheScreen()
    expect(patches()[0]!.body).toEqual({
      version: 1,
      status: 'IN_PROGRESS',
      assigneeId: null,
    })
    await waitFor(() =>
      expect(
        card('Dessiner le châssis').getByRole('button', {
          name: 'Déplacer vers « À faire » · Dessiner le châssis',
        }),
      ).toBeOnTheScreen(),
    )
    await waitFor(() =>
      expect(screen.getAllByText('Aucune tâche.')).toHaveLength(1),
    )

    // The assignee is chosen in a list, saved at once.
    await fireEvent.press(
      card('Dessiner le châssis').getByRole('button', {
        name: 'Modifier · Dessiner le châssis',
      }),
    )
    const choices = card('Dessiner le châssis')
    expect(
      choices.getByRole('radio', { name: 'Sans attribution' }),
    ).toBeChecked()
    await fireEvent.press(
      choices.getByRole('radio', { name: 'Sans attribution' }),
    )
    expect(patches()).toHaveLength(1)
    await fireEvent.press(choices.getByRole('radio', { name: 'Louve' }))
    await waitFor(() =>
      expect(
        card('Dessiner le châssis').getByText('Attribuée à · Louve'),
      ).toBeOnTheScreen(),
    )
    expect(patches()[1]!.body).toEqual({
      version: 2,
      status: 'IN_PROGRESS',
      assigneeId: profile.id,
    })
    await fireEvent.press(
      card('Dessiner le châssis').getByRole('button', {
        name: 'Fermer · Dessiner le châssis',
      }),
    )
    expect(
      card('Dessiner le châssis').queryByRole('radio', { name: 'Papa' }),
    ).toBeNull()
    // The saved task takes its place: the board is not read again.
    expect(sentTo(calls, 'GET', tasksPath)).toHaveLength(boardReads)
  },
)

itAcrossScreens(
  'reloads the board when another account changed the card first',
  async () => {
    const { calls, state } = projectServer()
    await openRobot()
    const boardReads = sentTo(calls, 'GET', tasksPath).length
    // Another account moved the card meanwhile.
    Object.assign(state.tasks[0]!, { status: 'DONE', version: 2 })
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Déplacer vers « En cours » · Dessiner le châssis',
      }),
    )
    expect(
      await screen.findByText(
        'Cette tâche a changé. Vérifie son état avant de réessayer.',
      ),
    ).toBeOnTheScreen()
    expect(
      card('Dessiner le châssis').getByRole('button', {
        name: 'Déplacer vers « À faire » · Dessiner le châssis',
      }),
    ).toBeOnTheScreen()
    expect(screen.queryByText('Tâche enregistrée.')).toBeNull()
    expect(sentTo(calls, 'GET', tasksPath)).toHaveLength(boardReads + 1)
  },
)

itAcrossScreens('shows a failed change on its card', async () => {
  projectServer({
    [`PATCH ${tasksPath}/${id(10)}`]: apiError('INTERNAL_ERROR', 500),
  })
  await openRobot()
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Déplacer vers « Terminé » · Dessiner le châssis',
    }),
  )
  expect(
    await card('Dessiner le châssis').findByRole('alert'),
  ).toBeOnTheScreen()
})

itAcrossScreens('adds a task to the board', async () => {
  const { calls } = projectServer()
  await openRobot()
  const add = screen.getByRole('button', { name: 'Ajouter la tâche' })
  expect(add).toBeDisabled()
  const boardReads = sentTo(calls, 'GET', tasksPath).length
  await fireEvent.changeText(
    screen.getByLabelText('Nom de la tâche'),
    'Souder les moteurs',
  )
  // The cards are closed: the only choices are those of the form.
  await fireEvent.press(screen.getByRole('radio', { name: 'Papa' }))
  await fireEvent.press(add)
  expect(
    await screen.findByRole('header', { name: 'Souder les moteurs' }),
  ).toBeOnTheScreen()
  expect(screen.getByText('Tâche enregistrée.')).toBeOnTheScreen()
  // The new task goes last, as the API sorts them, without a new read.
  const titles = screen
    .getAllByRole('header')
    .map((header) => header.props.children as unknown)
  expect(titles.indexOf('Souder les moteurs')).toBe(
    titles.indexOf('Dessiner le châssis') + 1,
  )
  expect(sentTo(calls, 'GET', tasksPath)).toHaveLength(boardReads)
  expect(sentTo(calls, 'POST', tasksPath)[0]!.body).toEqual({
    title: 'Souder les moteurs',
    assigneeId: admin.id,
  })
  expect(screen.getByLabelText('Nom de la tâche').props.value).toBe('')
})

itAcrossScreens('shows why a task cannot be added', async () => {
  projectServer({ [`POST ${tasksPath}`]: apiError('VALIDATION_ERROR', 400) })
  await openRobot()
  await fireEvent.changeText(screen.getByLabelText('Nom de la tâche'), 'Vis')
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter la tâche' }),
  )
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  expect(screen.getByLabelText('Nom de la tâche').props.value).toBe('Vis')
})

itAcrossScreens('retries a project that failed to load', async () => {
  let fail = true
  projectServer({
    [`GET ${projectPath}`]: () =>
      fail ? apiError('INTERNAL_ERROR', 500) : { body: robot },
  })
  await openProjects()
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Voir le projet · Construire notre robot',
    }),
  )
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  fail = false
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('header', { name: 'Dessiner le châssis' }),
  ).toBeOnTheScreen()
})

itAcrossScreens(
  'reloads the board when pulled down and when the app comes back',
  async () => {
    const comeBack = appState()
    const { calls, state } = projectServer()
    await openRobot()
    const boardReads = () => sentTo(calls, 'GET', tasksPath).length
    const before = boardReads()
    const profileReads = sentTo(calls, 'GET', '/me').length

    state.tasks[0]!.title = 'Dessiner la coque'
    await pullToRefresh()
    expect(
      await screen.findByRole('header', { name: 'Dessiner la coque' }),
    ).toBeOnTheScreen()
    expect(boardReads()).toBe(before + 1)
    // The profile of the session is not read again.
    expect(sentTo(calls, 'GET', '/me')).toHaveLength(profileReads)
    await waitFor(() => expect(pullControl().props.refreshing).toBe(false))

    // Back to the foreground, the projects board is read again.
    await comeBack()
    await waitFor(() => expect(boardReads()).toBe(before + 2))
    expect(focusManager.isFocused()).toBe(true)
  },
)

itAcrossScreens('reads the board along with the project', async () => {
  let showProject = () => {}
  const { calls } = projectServer({
    [`GET ${projectPath}`]: () =>
      new Promise((resolve) => {
        showProject = () => resolve({ body: robot })
      }),
  })
  await openProjects()
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Voir le projet · Construire notre robot',
    }),
  )
  await waitFor(() => expect(sentTo(calls, 'GET', tasksPath)).toHaveLength(1))
  expect(sentTo(calls, 'GET', `${projectPath}/proposals`)).toHaveLength(1)
  expect(screen.queryByText('Un robot qui suit une ligne.')).toBeNull()
  await act(async () => showProject())
  expect(
    await screen.findByRole('header', { name: 'Dessiner le châssis' }),
  ).toBeOnTheScreen()
})
