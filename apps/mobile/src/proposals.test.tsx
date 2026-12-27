import { Linking } from 'react-native'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native'
import { MutationCache, QueryCache } from '@tanstack/react-query'
import { maxParentCodeInput } from '@promethee/api-client'
import type { PlanProposal, ProjectTask } from '@promethee/api-client'
import { App } from './App'
import {
  apiError,
  homeReads,
  info,
  learning,
  lessonPath,
  mockApi,
  parentProfile,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
} from './test/api'
import type { Reply, Sent } from './test/api'
import { inaccessibleControls } from './test/a11y'
import { cacheText } from './test/assistant'
import { appState, pullToRefresh } from './test/screen'
import {
  id,
  itAcrossScreens,
  planProposal,
  planStep,
  projectPath,
  proposalsPath,
  robot,
} from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
  network.online = true
})

afterEach(() => jest.restoreAllMocks())

const network = { online: true }
const tasksPath = `${projectPath}/tasks`
const decisionPath = (proposal: number) =>
  `${proposalsPath}/${id(proposal)}/decision`
const parentCode = '24681357'

/** The lesson of the fixtures, linked to a step. */
const lesson = {
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
  title: 'Première esquisse',
  completed: false,
}

/** A proposal of three steps: alone, with the adult, refused. */
const mixed = () =>
  planProposal(20, [
    planStep(21, {
      title: 'Dessiner le boîtier',
      phase: 'Préparer',
      description: 'Sur papier, à main levée.',
    }),
    planStep(22, {
      title: 'Souder les fils',
      mode: 'WITH_ADULT',
      adultRequired: true,
      lesson,
    }),
    planStep(23, {
      title: 'Brancher sur le secteur',
      description: 'Texte caché d’une étape refusée.',
      mode: 'WITH_ADULT',
      hazard: 'mains-voltage',
      adultRequired: true,
    }),
  ])

type Route = Reply | ((sent: Sent) => Reply | Promise<Reply>)

/**
 * A server keeping the card « À valider » and the board of the robot:
 * `me` signs in, a decision removes the proposal and adds the steps
 * accepted. While `network.online` is false, every route fails.
 */
function planServer(
  proposals: PlanProposal[],
  { me = parentProfile as object, routes = {} as Record<string, Route> } = {},
) {
  const state = { proposals, tasks: [] as ProjectTask[] }
  const decide: Route = ({ path, body }) => {
    const decided = state.proposals.find(({ id }) => path.includes(id))!
    const { steps } = body as { steps: { id: string; accept: boolean }[] }
    const created = decided.steps
      .filter((step) =>
        steps.some(({ id, accept }) => accept && id === step.id),
      )
      .map((step): ProjectTask => ({
        id: id(100 + step.position),
        title: step.title,
        status: 'TODO',
        assigneeId: null,
        version: 1,
        description: step.description,
        phase: step.phase,
        position: step.position,
        mode: step.mode,
        hazard: null,
        lesson: step.lesson,
      }))
    state.proposals = state.proposals.filter((entry) => entry !== decided)
    state.tasks = [...state.tasks, ...created]
    return { body: { created } }
  }
  const all: Record<string, Route> = {
    'GET /info': info,
    'GET /me': { body: me },
    ...homeReads,
    'GET /me/resume': resume,
    'GET /projects': { body: { entries: [robot], hasMore: false } },
    [`GET ${projectPath}`]: { body: robot },
    [`GET ${tasksPath}`]: () => ({
      body: { tasks: state.tasks, assignees: [] },
    }),
    [`GET ${projectPath}/materials`]: { body: { entries: [] } },
    [`GET ${proposalsPath}`]: () => ({ body: { proposals: state.proposals } }),
    [`POST ${decisionPath(20)}`]: decide,
    [`POST ${decisionPath(30)}`]: decide,
    ...routes,
  }
  const calls = mockApi(
    Object.fromEntries(
      Object.entries(all).map(([route, reply]) => [
        route,
        (sent: Sent) => {
          if (!network.online) throw new TypeError('Network request failed')
          return typeof reply === 'function' ? reply(sent) : reply
        },
      ]),
    ),
  )
  return { calls, state }
}

async function openRobot() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(await screen.findByRole('button', { name: 'Projets' }))
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Voir le projet · Construire notre robot',
    }),
  )
  await screen.findByRole('header', { name: 'Matériel' })
}

const title = 'À valider'
const box = (step: string) =>
  screen.getByRole('checkbox', { name: `Ajouter « ${step} »` })
const decideButton = () =>
  screen.getByRole('button', { name: /^Valider ma sélection · / })
const dismissButton = () =>
  screen.getByRole('button', { name: /^Écarter la proposition · / })
const codeField = () => screen.getByLabelText('Code parent')

/** The bodies of the decisions sent for a proposal. */
const decisions = (calls: Sent[], proposal = 20) =>
  sentTo(calls, 'POST', decisionPath(proposal)).map(({ body }) => body)

itAcrossScreens('shows nothing while no proposal waits', async () => {
  const { calls } = planServer([])
  await openRobot()
  await waitFor(() =>
    expect(sentTo(calls, 'GET', proposalsPath)).toHaveLength(1),
  )
  expect(screen.queryByRole('header', { name: title })).toBeNull()
  expect(screen.getByRole('header', { name: 'Tâches' })).toBeOnTheScreen()
})

itAcrossScreens(
  'lists the steps as the API computed them, ticks nothing, and refuses a hazard for good',
  async () => {
    planServer([mixed()])
    await openRobot()
    expect(await screen.findByRole('header', { name: title })).toBeOnTheScreen()
    expect(
      screen.getByText(/^L’assistant a proposé ces étapes/),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('header', {
        name: /^Proposé par l’assistant de Louve, le /,
      }),
    ).toBeOnTheScreen()
    // Nothing is ticked at first, and nothing is sent yet.
    for (const step of ['Dessiner le boîtier', 'Souder les fils'])
      expect(box(step)).not.toBeChecked()
    expect(decideButton()).toBeDisabled()
    // The modes, the phase, the description and the stop rules.
    expect(screen.getByText('Je fais seul')).toBeOnTheScreen()
    expect(
      screen.getAllByText('Avec un adulte à côté, du début à la fin'),
    ).toHaveLength(2)
    expect(screen.getByText('Phase : Préparer')).toBeOnTheScreen()
    expect(screen.getByText('Sur papier, à main levée.')).toBeOnTheScreen()
    expect(screen.getByText(/^Fumée, odeur, bruit bizarre/)).toBeOnTheScreen()
    expect(screen.getByText('Avec ton adulte')).toBeOnTheScreen()
    // A step the workshop refuses can never be ticked, and hides its words.
    expect(box('Brancher sur le secteur')).toBeDisabled()
    expect(
      screen.getByText(
        'Refusée par l’atelier : plus de 24 V, prise de courant ou secteur (230 V).',
      ),
    ).toBeOnTheScreen()
    expect(screen.queryByText('Texte caché d’une étape refusée.')).toBeNull()
    await fireEvent.press(box('Brancher sur le secteur'))
    expect(box('Brancher sur le secteur')).not.toBeChecked()
    // The card stands above the tasks.
    const headers = screen
      .getAllByRole('header')
      .map((node) => node.props.children as unknown)
    expect(headers.indexOf(title)).toBeLessThan(headers.indexOf('Tâches'))
  },
)

itAcrossScreens(
  'accepts the steps ticked, refuses the others and reads the card and the board again',
  async () => {
    const { calls } = planServer([mixed()])
    await openRobot()
    await screen.findByRole('header', { name: title })
    await fireEvent.press(box('Dessiner le boîtier'))
    expect(box('Dessiner le boîtier')).toBeChecked()
    // An adult is there: no parent code is asked.
    expect(screen.queryByLabelText('Code parent')).toBeNull()
    await fireEvent.press(box('Souder les fils'))
    await fireEvent.press(box('Souder les fils'))
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText('1 tâche ajoutée au projet.'),
    ).toBeOnTheScreen()
    expect(decisions(calls)).toEqual([
      {
        steps: [
          { id: id(21), accept: true },
          { id: id(22), accept: false },
          { id: id(23), accept: false },
        ],
      },
    ])
    // The proposal is gone, its step is a task of the board.
    expect(screen.queryByText(/^Proposé par l’assistant/)).toBeNull()
    expect(
      await screen.findByRole('header', { name: 'Dessiner le boîtier' }),
    ).toBeOnTheScreen()
    expect(sentTo(calls, 'GET', proposalsPath)).toHaveLength(2)
    expect(sentTo(calls, 'GET', tasksPath)).toHaveLength(2)
    // The task keeps its mode, its phase and its stop rule, as on the site.
    expect(screen.getByText('Je fais seul')).toBeOnTheScreen()
    expect(screen.getByText('Phase : Préparer')).toBeOnTheScreen()
    expect(screen.getByText(/^Fumée, odeur, bruit bizarre/)).toBeOnTheScreen()
  },
)

itAcrossScreens('dismisses a whole proposal without a code', async () => {
  const { calls } = planServer([mixed()], { me: profile })
  await openRobot()
  await screen.findByRole('header', { name: title })
  await fireEvent.press(box('Souder les fils'))
  await fireEvent.changeText(codeField(), parentCode)
  await fireEvent.press(dismissButton())
  expect(
    await screen.findByText('Proposition écartée : aucune tâche ajoutée.'),
  ).toBeOnTheScreen()
  expect(decisions(calls)).toEqual([
    {
      steps: [
        { id: id(21), accept: false },
        { id: id(22), accept: false },
        { id: id(23), accept: false },
      ],
    },
  ])
})

itAcrossScreens(
  'reads the card again after a board that moved, and leaves only « Écarter »',
  async () => {
    const { calls } = planServer([mixed()], {
      routes: { [`POST ${decisionPath(20)}`]: apiError('CONFLICT', 409) },
    })
    await openRobot()
    await screen.findByRole('header', { name: title })
    await fireEvent.press(box('Dessiner le boîtier'))
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText(
        'Le projet a changé depuis cette proposition. Écarte-la, puis demande une nouvelle proposition à l’assistant.',
      ),
    ).toBeOnTheScreen()
    await waitFor(() =>
      expect(sentTo(calls, 'GET', proposalsPath)).toHaveLength(2),
    )
    expect(decideButton()).toBeDisabled()
    expect(dismissButton()).toBeEnabled()
    // Not the message of a task of the board.
    expect(screen.queryByText(/^Cette tâche a changé/)).toBeNull()
  },
)

itAcrossScreens(
  'tells a hazard read again by the API, and reads the card again',
  async () => {
    const { calls } = planServer([mixed()], {
      routes: {
        [`POST ${decisionPath(20)}`]: apiError('HAZARD_REFUSED', 409, {
          hazard: 'mains-voltage',
        }),
      },
    })
    await openRobot()
    await screen.findByRole('header', { name: title })
    await fireEvent.press(box('Dessiner le boîtier'))
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText(/^L’atelier refuse cette étape/),
    ).toBeOnTheScreen()
    await waitFor(() =>
      expect(sentTo(calls, 'GET', proposalsPath)).toHaveLength(2),
    )
    expect(decideButton()).toBeEnabled()
  },
)

itAcrossScreens(
  'asks the parent code of a child for a step with the adult, and keeps it nowhere',
  async () => {
    const seen: string[] = []
    const watch = (event: unknown) => {
      const { query, mutation } = event as {
        query?: { state: unknown; queryKey: unknown }
        mutation?: { state: unknown; options: unknown }
      }
      seen.push(
        JSON.stringify([query?.queryKey, query?.state, mutation?.state]),
      )
    }
    const queries = QueryCache.prototype.notify
    const mutations = MutationCache.prototype.notify
    jest.spyOn(QueryCache.prototype, 'notify').mockImplementation(function (
      this: QueryCache,
      event,
    ) {
      watch(event)
      return queries.call(this, event)
    })
    jest.spyOn(MutationCache.prototype, 'notify').mockImplementation(function (
      this: MutationCache,
      event,
    ) {
      watch(event)
      return mutations.call(this, event)
    })
    const background = appState()
    let accept: Route = apiError('PARENT_CODE_INVALID', 403)
    const { calls } = planServer([mixed()], {
      me: profile,
      routes: {
        [`POST ${decisionPath(20)}`]: (sent) =>
          typeof accept === 'function' ? accept(sent) : accept,
      },
    })
    await openRobot()
    await screen.findByRole('header', { name: title })
    await fireEvent.press(box('Souder les fils'))
    // Hidden, numeric, out of the autofill and the suggestions.
    expect(codeField()).toHaveProp('secureTextEntry', true)
    expect(codeField()).toHaveProp('keyboardType', 'number-pad')
    expect(codeField()).toHaveProp('autoComplete', 'off')
    expect(codeField()).toHaveProp('importantForAutofill', 'no')
    expect(codeField()).toHaveProp('autoCorrect', false)
    expect(codeField()).toHaveProp('maxLength', maxParentCodeInput)
    expect(
      screen.getByText(
        'Les étapes « Avec ton adulte » s’ajoutent quand ton adulte tape son code.',
      ),
    ).toBeOnTheScreen()
    expect(decideButton()).toBeDisabled()

    await fireEvent.changeText(codeField(), '11111111')
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText(/^Ce code parent n’est pas le bon/),
    ).toBeOnTheScreen()
    // Emptied as soon as it is sent.
    expect(codeField()).toHaveProp('value', '')
    expect(decideButton()).toBeDisabled()

    accept = (sent) => {
      const { steps } = sent.body as {
        steps: { id: string; accept: boolean }[]
      }
      expect(steps.filter((step) => step.accept)).toEqual([
        { id: id(22), accept: true },
      ])
      return {
        body: {
          created: [
            {
              id: id(122),
              title: 'Souder les fils',
              status: 'TODO',
              assigneeId: null,
              version: 1,
            },
          ],
        },
      }
    }
    await fireEvent.changeText(codeField(), parentCode)
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText('1 tâche ajoutée au projet.'),
    ).toBeOnTheScreen()
    expect(
      decisions(calls).map(
        (body) => (body as { parentCode?: string }).parentCode,
      ),
    ).toEqual(['11111111', parentCode])

    // Neither a query, nor a mutation, nor the phone kept the code.
    await background()
    await waitFor(() => expect(cacheText()).toContain('"project-board"'))
    expect(seen.length).toBeGreaterThan(0)
    for (const text of [...seen, cacheText(), ...secureStore.values()]) {
      expect(text).not.toContain(parentCode)
      expect(text).not.toContain('11111111')
    }
  },
)

itAcrossScreens(
  'lets a child add alone the steps « Je fais seul » the API allows, and asks the code for the others',
  async () => {
    const alone = planProposal(30, [
      // SOLO, its lesson done, « Je fais seul » allowed by the parent.
      planStep(31, {
        title: 'Peindre le boîtier',
        lesson: { ...lesson, completed: true },
      }),
      // SOLO without a lesson done: the API asks the adult.
      planStep(32, { title: 'Ranger la table', adultRequired: true }),
    ])
    const { calls } = planServer([alone], { me: profile })
    await openRobot()
    await screen.findByRole('header', { name: title })
    expect(
      screen.getByRole('button', { name: 'Leçon liée : Première esquisse' }),
    ).toBeOnTheScreen()
    await fireEvent.press(box('Peindre le boîtier'))
    expect(screen.queryByLabelText('Code parent')).toBeNull()
    await fireEvent.press(box('Ranger la table'))
    await fireEvent.changeText(codeField(), parentCode)
    // Unticked, the step takes the code away with its field: the code goes
    // only with a step that needs the adult.
    await fireEvent.press(box('Ranger la table'))
    expect(screen.queryByLabelText('Code parent')).toBeNull()
    await fireEvent.press(box('Ranger la table'))
    expect(codeField()).toHaveProp('value', '')
    await fireEvent.press(box('Ranger la table'))
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText('1 tâche ajoutée au projet.'),
    ).toBeOnTheScreen()
    expect(decisions(calls, 30)).toEqual([
      {
        steps: [
          { id: id(31), accept: true },
          { id: id(32), accept: false },
        ],
      },
    ])
  },
)

itAcrossScreens('opens the lesson of a step in the app', async () => {
  planServer([mixed()], {
    routes: {
      'GET /paths/freecad': { body: learning.course },
      'GET /artifacts': { body: learning.artifacts },
      [`GET ${lessonPath}`]: { body: learning.lesson },
      [`GET ${lessonPath}/exercise`]: {
        body: { ...learning.exercise, result: null },
      },
      [`GET ${lessonPath}/bookmark`]: {
        body: { step: null, furthestStep: null },
      },
      [`GET ${lessonPath}/completion`]: { body: { completedAt: null } },
      [`GET ${lessonPath}/quiz`]: { body: null },
      [`GET ${lessonPath}/realization`]: { body: { realization: null } },
    },
  })
  jest.spyOn(Linking, 'openURL')
  await openRobot()
  await screen.findByRole('header', { name: title })
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Apprendre d’abord : Première esquisse',
    }),
  )
  expect(
    await screen.findByRole('header', { name: 'Première esquisse' }),
  ).toBeOnTheScreen()
  expect(Linking.openURL).not.toHaveBeenCalled()
})

itAcrossScreens(
  'needs the network: nothing kept on the phone, a decision offline told',
  async () => {
    const background = appState()
    const { calls } = planServer([mixed()])
    await openRobot()
    await screen.findByRole('header', { name: title })
    // The board is kept on the phone, never the proposals.
    await background()
    await waitFor(() => expect(cacheText()).toContain('"project-board"'))
    expect(cacheText()).not.toContain('plan-proposals')
    expect(cacheText()).not.toContain('Souder les fils')

    network.online = false
    await fireEvent.press(box('Dessiner le boîtier'))
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText('Impossible de joindre l’API.'),
    ).toBeOnTheScreen()
    // The card stays, to be sent again once back online.
    expect(box('Dessiner le boîtier')).toBeChecked()
    network.online = true
    await fireEvent.press(decideButton())
    expect(
      await screen.findByText('1 tâche ajoutée au projet.'),
    ).toBeOnTheScreen()
    expect(decisions(calls)).toHaveLength(2)
  },
)

itAcrossScreens(
  'hides the card read without the network, and shows it once read again',
  async () => {
    let reachable = false
    planServer([mixed()], {
      routes: {
        [`GET ${proposalsPath}`]: () => {
          if (!reachable) throw new TypeError('Network request failed')
          return { body: { proposals: [mixed()] } }
        },
      },
    })
    await openRobot()
    expect(screen.queryByRole('header', { name: title })).toBeNull()
    expect(screen.queryByText('Impossible de joindre l’API.')).toBeNull()
    reachable = true
    await pullToRefresh()
    expect(await screen.findByRole('header', { name: title })).toBeOnTheScreen()
  },
)

itAcrossScreens('tells a card that failed to load, with a retry', async () => {
  let fail = true
  planServer([mixed()], {
    routes: {
      [`GET ${proposalsPath}`]: () =>
        fail
          ? apiError('INTERNAL_ERROR', 500)
          : { body: { proposals: [mixed()] } },
    },
  })
  await openRobot()
  expect(await screen.findByRole('header', { name: title })).toBeOnTheScreen()
  fail = false
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText(/^Proposé par l’assistant/)).toBeOnTheScreen()
})

itAcrossScreens(
  'shows on a task of a plan its hazard, its rule and its lesson',
  async () => {
    planServer([], {
      routes: {
        [`GET ${tasksPath}`]: {
          body: {
            assignees: [],
            tasks: [
              {
                id: id(40),
                title: 'Couper le secteur',
                status: 'TODO',
                assigneeId: null,
                version: 1,
                description: null,
                phase: null,
                position: 0,
                mode: 'WITH_ADULT',
                hazard: 'mains-voltage',
                lesson: null,
              },
              {
                id: id(41),
                title: 'Souder',
                status: 'TODO',
                assigneeId: null,
                version: 1,
                mode: 'WITH_ADULT',
                lesson,
              },
              // A task of before T6 shows nothing more.
              {
                id: id(42),
                title: 'Ancienne tâche',
                status: 'TODO',
                assigneeId: null,
                version: 1,
              },
            ],
          },
        },
      },
    })
    await openRobot()
    expect(
      await screen.findByText(/^Geste réservé à l’adulte : plus de 24 V/),
    ).toBeOnTheScreen()
    expect(screen.getAllByText(/^Avant de commencer, ton adulte/)).toHaveLength(
      1,
    )
    expect(
      screen.getByRole('button', {
        name: 'Apprendre d’abord : Première esquisse',
      }),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'passes the accessibility audit and speaks English',
  async () => {
    planServer([mixed()], { me: profile })
    await openRobot()
    await screen.findByRole('header', { name: title })
    await fireEvent.press(box('Souder les fils'))
    expect(inaccessibleControls().slice(1)).toEqual([])
    // Two proposals would have their buttons told apart by their heading.
    expect(decideButton().props.accessibilityLabel).toMatch(
      /^Valider ma sélection · Proposé par l’assistant de Louve/,
    )
    await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
    expect(
      await screen.findByRole('header', { name: 'To validate' }),
    ).toBeOnTheScreen()
    const card = within(
      screen.getByRole('header', {
        name: /^Proposed by the assistant of Louve/,
      }).parent!,
    )
    expect(card.getByText('I do it alone')).toBeOnTheScreen()
    expect(
      screen.getByRole('checkbox', { name: 'Add “Souder les fils”' }),
    ).toBeChecked()
    expect(screen.getByLabelText('Parent code')).toBeOnTheScreen()
    expect(
      screen.getByText(
        'Refused by the workshop: above 24 V, wall socket or mains (230 V).',
      ),
    ).toBeOnTheScreen()
  },
)
