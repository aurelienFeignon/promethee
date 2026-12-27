import { AccessibilityInfo, Linking } from 'react-native'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native'
import { circuitLessonPaths, printLessonPaths } from '@promethee/api-client'
import { App } from './App'
import { streamTimeoutMs } from './api'
import {
  accountReads,
  apiError,
  homeReads,
  info,
  learning,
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
import {
  at,
  cacheText,
  message,
  pieces,
  streamedTurn as streamed,
} from './test/assistant'
import { appState } from './test/screen'
import { id, multiScreen, planProposal, planStep, robot } from './test/workshop'

/** Renders of the links under each answer, by its text: one per bubble. */
const mockBubbleRenders = new Map<string, number>()
jest.mock('./assistant/Markdown', () => {
  const actual = jest.requireActual<typeof import('./assistant/Markdown')>(
    './assistant/Markdown',
  )
  return {
    ...actual,
    MessageLinks: (props: Parameters<typeof actual.MessageLinks>[0]) => {
      mockBubbleRenders.set(
        props.source,
        (mockBubbleRenders.get(props.source) ?? 0) + 1,
      )
      return actual.MessageLinks(props)
    },
  }
})

beforeEach(() => {
  mockBubbleRenders.clear()
  secureStore.clear()
  storeSession()
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
})

afterEach(() => jest.restoreAllMocks())

const key = {
  id: id(20),
  provider: 'ANTHROPIC',
  label: 'Clé de l’atelier',
  createdAt: '2026-12-20T10:00:00.000Z',
  verifiedAt: '2026-12-21T10:00:00.000Z',
}
const spare = { ...key, id: id(21), label: 'Clé de secours' }
const conversationId = id(30)
const older = id(31)

const question = message(1, { role: 'USER', content: 'Quelle buse ?' })
const answer = message(2, {
  content: 'Une buse de **0,4 mm**.',
  toolCalls: [{ name: 'inventory_search', status: 'ok', size: 120 }],
})

const conversation = (
  messages: object[] = [question, answer],
  fields = {},
) => ({
  id: conversationId,
  credentialId: key.id,
  model: 'claude-sonnet-5-6',
  createdAt: at,
  updatedAt: at,
  messages,
  ...fields,
})

const conversationPath = `/agent/conversations/${conversationId}`

/** Messages the server stored after the first two, as turns end. */
const stored: object[] = []
/** The phone reaches the workshop. */
const network = { online: true }

/** A turn that streams, stored as it ends with the first two messages. */
const streamedTurn = (text?: string, first?: number) =>
  streamed((...messages) => stored.push(...messages), text, first)

beforeEach(() => {
  stored.length = 0
  network.online = true
})

/**
 * The workshop of an adult with a key and one conversation, whose turns
 * are stored as they end. Without network, every request fails.
 */
function adultServer(routes: Record<string, Reply | ((sent: Sent) => Reply)>) {
  const all: Record<string, Reply | ((sent: Sent) => Reply)> = {
    'GET /info': { body: { ...info.body, aiAvailable: true } },
    'GET /me': { body: parentProfile },
    'GET /me/resume': resume,
    ...homeReads,
    ...accountReads,
    'GET /provider-credentials': { body: [key, spare] },
    'GET /agent/conversations': {
      body: [
        { id: conversationId, updatedAt: at },
        { id: older, updatedAt: '2026-12-26T09:00:00.000Z' },
      ],
    },
    [`GET ${conversationPath}`]: () => ({
      body: conversation([question, answer, ...stored]),
    }),
    'GET /agent/usage': { body: { used: 3, limit: 50 } },
    ...routes,
  }
  return mockApi(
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
}

async function openAssistant() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Demander à l’assistant' }),
  )
}

/** « Nouvelle conversation », then the conversations, newest first. */
const conversationChips = () =>
  within(screen.getByLabelText('Conversations')).getAllByRole('radio')

const input = () => screen.getByLabelText('Ta question')
const sendButton = () => screen.getByRole('button', { name: 'Envoyer' })
const stopButton = () => screen.getByRole('button', { name: 'Arrêter' })

async function ask(text: string) {
  await fireEvent.changeText(input(), text)
  await fireEvent.press(sendButton())
}

it('opens the latest conversation of an adult, with its tools and the usage', async () => {
  adultServer({})
  await openAssistant()
  expect(await screen.findByText('Quelle buse ?')).toBeOnTheScreen()
  expect(screen.getByText('0,4 mm')).toBeOnTheScreen()
  expect(screen.getByText('A consulté l’inventaire')).toBeOnTheScreen()
  expect(screen.getByText('3 / 50 messages aujourd’hui')).toBeOnTheScreen()
  expect(
    screen.getByText('Clé : Clé de l’atelier · Claude Sonnet 5.6 · équilibré'),
  ).toBeOnTheScreen()
  expect(screen.getByText(/^L’assistant a besoin du réseau/)).toBeOnTheScreen()
  // The latest conversation is checked, the older one may be opened.
  const chips = conversationChips()
  expect(chips[1]).toBeChecked()
  expect(chips[2]).not.toBeChecked()
})

it('streams the answer of a new conversation, piece by piece, then gives it the focus', async () => {
  const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent')
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
  const turn = streamedTurn('Quelle vitesse ?')
  const created = conversation([], { id: id(32) })
  const calls = adultServer({
    'GET /agent/conversations': { body: [] },
    'POST /agent/conversations': { status: 201, body: created },
    [`GET /agent/conversations/${id(32)}`]: () => ({
      body: { ...created, messages: stored },
    }),
    [`POST /agent/conversations/${id(32)}/messages`]: turn.route,
  })
  await openAssistant()
  expect(
    await screen.findByText(/^Pose une question sur l’atelier/),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('radio', { name: 'Clé de secours' }))
  await fireEvent.press(
    screen.getByRole('radio', { name: 'Claude Haiku 5.5 · rapide' }),
  )
  await ask('  Quelle vitesse ?  ')
  expect(sentTo(calls, 'POST', '/agent/conversations')[0]!.body).toEqual({
    credentialId: spare.id,
    model: 'claude-haiku-5-5',
  })
  const sent = sentTo(calls, 'POST', `/agent/conversations/${id(32)}/messages`)
  expect(sent[0]!.body).toEqual({ content: 'Quelle vitesse ?' })
  // Behind Access, with the device key, as every request of the app.
  expect(sent[0]!.headers['cf-access-token']).toBeTruthy()
  expect(sent[0]!.headers.authorization).toMatch(/^Bearer /)
  expect(sent[0]!.headers.accept).toBe('text/event-stream')

  await turn.start()
  expect(await screen.findByText('en train d’écrire…')).toBeOnTheScreen()
  expect(screen.getByText('Quelle vitesse ?')).toBeOnTheScreen()
  // Accepted: the field is emptied, and nothing more can be sent.
  expect(input()).toHaveProp('value', '')
  expect(stopButton()).toBeEnabled()
  await turn.stream.send({ type: 'delta', text: 'Environ ' })
  await turn.stream.ping()
  await turn.stream.send({ type: 'delta', text: '60 mm/s' }, true)
  await pieces()
  expect(screen.getByText('Environ 60 mm/s')).toBeOnTheScreen()
  await turn.finish({ content: 'Environ 60 mm/s.' })
  expect(await screen.findByText('Environ 60 mm/s.')).toBeOnTheScreen()
  expect(screen.queryByText('en train d’écrire…')).toBeNull()
  expect(stopButton()).toBeDisabled()
  // Read once, whole, at the end: the focus moves to the answer.
  await waitFor(() =>
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus'),
  )
  expect(announce).not.toHaveBeenCalled()
  // Lists, usage and the conversation are read again by REST.
  await waitFor(() =>
    expect(sentTo(calls, 'GET', '/agent/usage').length).toBeGreaterThan(1),
  )
})

it('sends to the conversation shown, with a time limit of its own', async () => {
  const timeout = jest.spyOn(AbortSignal, 'timeout')
  const turn = streamedTurn()
  adultServer({ [`POST ${conversationPath}/messages`]: turn.route })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Et la température ?')
  await turn.start()
  expect(timeout).toHaveBeenCalledWith(streamTimeoutMs)
  await turn.finish({ content: '200 °C.' })
  expect(await screen.findByText('200 °C.')).toBeOnTheScreen()
})

it('stops a turn, then resumes it', async () => {
  const turn = streamedTurn()
  const second = streamedTurn(
    'Reprends ta réponse là où elle s’est arrêtée.',
    5,
  )
  let turns = 0
  const calls = adultServer({
    [`POST ${conversationPath}/messages`]: () =>
      (turns += 1) === 1 ? turn.route : second.route,
    [`POST ${conversationPath}/stop`]: { status: 204 },
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Et la température ?')
  await turn.start()
  await turn.stream.send({ type: 'delta', text: 'Commence à ' })
  await fireEvent.press(stopButton())
  expect(sentTo(calls, 'POST', `${conversationPath}/stop`)).toHaveLength(1)
  await turn.finish({ status: 'STOPPED', content: 'Commence à' })
  expect(await screen.findByText('Réponse interrompue')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Reprendre' }))
  expect(
    sentTo(calls, 'POST', `${conversationPath}/messages`)[1]!.body,
  ).toEqual({ content: 'Reprends ta réponse là où elle s’est arrêtée.' })
  await second.start()
  await second.finish({ content: '210 °C.' })
  expect(await screen.findByText('210 °C.')).toBeOnTheScreen()
})

it('keeps the conversation shown when another one tops the list', async () => {
  const foreground = appState()
  const turn = streamedTurn()
  const newer = id(33)
  let lists = 0
  const calls = adultServer({
    'GET /agent/conversations': () => ({
      body: [
        ...((lists += 1) > 1 ? [{ id: newer, updatedAt: at }] : []),
        { id: conversationId, updatedAt: at },
      ],
    }),
    [`POST ${conversationPath}/messages`]: turn.route,
    [`POST ${conversationPath}/stop`]: { status: 204 },
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Et la température ?')
  await turn.start()
  // Another device opens a conversation while the turn streams.
  await foreground()
  await waitFor(() => expect(conversationChips()).toHaveLength(3))
  expect(conversationChips()[2]).toBeChecked()
  await fireEvent.press(stopButton())
  expect(sentTo(calls, 'POST', `${conversationPath}/stop`)).toHaveLength(1)
  await turn.finish({ status: 'STOPPED', content: 'Commence à' })
  expect(await screen.findByText('Commence à')).toBeOnTheScreen()
  // The list read after the turn leaves the conversation where it was.
  await waitFor(() => expect(lists).toBeGreaterThan(2))
  expect(conversationChips()[2]).toBeChecked()
  expect(screen.getByText('Quelle buse ?')).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', `/agent/conversations/${newer}`)).toEqual([])
})

it('renders only the answer that streams, at each piece', async () => {
  const turn = streamedTurn()
  adultServer({ [`POST ${conversationPath}/messages`]: turn.route })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Et la température ?')
  await turn.start()
  await pieces()
  const before = mockBubbleRenders.get(answer.content)
  for (const text of ['Environ ', '200 ', '°C'] as const) {
    await turn.stream.send({ type: 'delta', text })
    await pieces()
  }
  expect(screen.getByText('Environ 200 °C')).toBeOnTheScreen()
  // The answer already stored never renders again.
  expect(mockBubbleRenders.get(answer.content)).toBe(before)
  await turn.finish({ content: '200 °C.' })
})

it('reads the conversation again by REST after a cut', async () => {
  const turn = streamedTurn()
  const calls = adultServer({
    [`POST ${conversationPath}/messages`]: turn.route,
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Et la température ?')
  await turn.start()
  await turn.stream.send({ type: 'delta', text: 'Le texte' })
  // The server stops the turn and stores the text received so far.
  stored.push(turn.user, {
    ...turn.reply,
    status: 'STOPPED',
    failure: 'DISCONNECTED',
    content: 'Le texte gardé',
  })
  await turn.stream.cut()
  // Told at once, then by the answer the server stored.
  expect(await screen.findByText('Le texte gardé')).toBeOnTheScreen()
  expect(
    screen.getAllByText(
      'La connexion a été coupée : la réponse s’est arrêtée.',
    ),
  ).toHaveLength(2)
  expect(sentTo(calls, 'GET', conversationPath).length).toBeGreaterThan(1)
  expect(screen.getByRole('button', { name: 'Reprendre' })).toBeOnTheScreen()
})

it('reads the conversation again back in the foreground', async () => {
  const foreground = appState()
  const calls = adultServer({})
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  const before = sentTo(calls, 'GET', conversationPath).length
  await foreground()
  await waitFor(() =>
    expect(sentTo(calls, 'GET', conversationPath).length).toBe(before + 1),
  )
})

it('reads a turn that streams elsewhere until it ends', async () => {
  let reads = 0
  const streaming = message(5, {
    status: 'STREAMING',
    content: 'Sur l’autre téléphone',
  })
  adultServer({
    [`GET ${conversationPath}`]: () => {
      reads += 1
      return {
        body: conversation([
          question,
          reads > 1
            ? { ...streaming, status: 'COMPLETE', content: 'Fini ailleurs.' }
            : { ...streaming, createdAt: new Date().toISOString() },
        ]),
      }
    },
  })
  await openAssistant()
  expect(await screen.findByText('Sur l’autre téléphone')).toBeOnTheScreen()
  expect(
    await screen.findByText('Fini ailleurs.', {}, { timeout: 4000 }),
  ).toBeOnTheScreen()
})

it('tells the tools as they run, and what is missing', async () => {
  const turn = streamedTurn()
  adultServer({ [`POST ${conversationPath}/messages`]: turn.route })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Il manque quoi ?')
  await turn.start()
  await turn.stream.send({
    type: 'tool',
    id: 'call-1',
    name: 'project_missing',
    status: 'running',
  })
  expect(
    await screen.findByText('Compare le matériel à l’inventaire…'),
  ).toBeOnTheScreen()
  await turn.stream.send({
    type: 'tool',
    id: 'call-1',
    name: 'project_missing',
    status: 'ok',
    missing: {
      projectId: id(50),
      lines: [
        {
          name: 'Servo SG90',
          unit: 'PIECE',
          required: 4,
          available: 1,
          shortage: 3,
          status: 'short',
        },
      ],
    },
  })
  await turn.stream.send({
    type: 'tool',
    id: 'call-2',
    name: 'plan_propose',
    status: 'ok',
    proposal: { projectId: id(50), proposalId: id(51), pending: 2, refused: 0 },
  })
  expect(
    await screen.findByText('A comparé le matériel à l’inventaire'),
  ).toBeOnTheScreen()
  expect(screen.getByText('Servo SG90')).toBeOnTheScreen()
  expect(screen.getByText('il te manque')).toBeOnTheScreen()
  expect(
    screen.getByText(/2 étapes attendent dans la carte « À valider »/),
  ).toBeOnTheScreen()
  await turn.finish({
    content: 'Il manque 3 servos.',
    toolCalls: [{ name: 'project_missing', status: 'ok', size: 200 }],
  })
  expect(await screen.findByText('Il manque 3 servos.')).toBeOnTheScreen()
  // The chips stay for this visit: REST never gives them back.
  expect(screen.getByText('Servo SG90')).toBeOnTheScreen()
})

it('opens on the site what the app cannot do, and a link of the answer', async () => {
  const turn = streamedTurn()
  adultServer({
    [`GET ${conversationPath}`]: {
      body: conversation([
        question,
        {
          ...answer,
          content:
            'Voir [la doc](https://wiki.freecad.org/Pad) et [ça](https://exemple.test).',
        },
      ]),
    },
    [`POST ${conversationPath}/messages`]: turn.route,
  })
  await openAssistant()
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Ouvrir le lien : la doc' }),
  )
  expect(Linking.openURL).toHaveBeenCalledWith('https://wiki.freecad.org/Pad')
  // A link outside the list stays text.
  expect(screen.queryByRole('button', { name: /ça/ })).toBeNull()
  await ask('Un gabarit ?')
  await turn.start()
  await turn.stream.send({
    type: 'tool',
    id: 'call-1',
    name: 'stl_template_suggest',
    status: 'ok',
    template: { slug: 'cube', path: '/library/templates/cube?size=20' },
  })
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Ouvrir le gabarit, sur le site',
    }),
  )
  expect(Linking.openURL).toHaveBeenLastCalledWith(
    `${server}/library/templates/cube?size=20`,
  )
  await turn.stream.end()
})

it('renders the restricted Markdown of an answer as native texts', async () => {
  adultServer({
    [`GET ${conversationPath}`]: {
      body: conversation([
        question,
        {
          ...answer,
          toolCalls: [
            { name: 'lesson_read', status: 'refused', size: 0 },
            { name: 'project_read', status: 'error', size: 0 },
          ],
          content: [
            '## Réglages',
            'Une *buse* et `G28`, voir [le site](/paths/freecad).',
            '',
            '- premier',
            '- second',
            '',
            '1. un',
            '2. deux',
            '',
            '```',
            'G1 X10 <b>',
            '```',
          ].join('\n'),
        },
      ]),
    },
  })
  await openAssistant()
  expect(await screen.findByText('Réglages')).toBeOnTheScreen()
  expect(screen.getByText('buse')).toBeOnTheScreen()
  expect(screen.getByText('G28')).toBeOnTheScreen()
  expect(screen.getAllByText(/^• /)).toHaveLength(2)
  expect(screen.getByText(/^2\. /)).toBeOnTheScreen()
  // HTML stays text.
  expect(screen.getByText('G1 X10 <b>')).toBeOnTheScreen()
  expect(screen.getByText('Lecture refusée : une leçon')).toBeOnTheScreen()
  expect(screen.getByText('Lecture impossible : le projet')).toBeOnTheScreen()
  // A path of the instance opens on the site.
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ouvrir le lien : le site' }),
  )
  expect(Linking.openURL).toHaveBeenCalledWith(`${server}/paths/freecad`)
})

it(
  'opens in the app the print slip and the diagram check of a notice',
  async () => {
    const turn = streamedTurn()
    adultServer({
      [`POST ${conversationPath}/messages`]: turn.route,
      [`GET /artifacts/${id(60)}/print-slip`]: {
        body: {
          artifact: { ...learning.artifacts.entries[0]!, id: id(60) },
          check: { ok: true, triangles: 12, size: [40, 25, 5] },
        },
      },
      'GET /inventory': { body: { entries: [], hasMore: false } },
      'GET /children': { body: [] },
    })
    await openAssistant()
    await screen.findByText('Quelle buse ?')
    await ask('Et le reste ?')
    await turn.start()
    const tool = (n: number, fields: object) =>
      turn.stream.send({
        type: 'tool',
        id: `call-${n}`,
        status: 'ok',
        ...fields,
      })
    await tool(1, {
      name: 'slip_prepare',
      print: { lessonRequired: false, path: `/library/${id(60)}/print` },
    })
    await tool(2, {
      name: 'slip_prepare',
      print: { lessonRequired: true, path: printLessonPaths[0] },
    })
    const circuit = {
      refusals: [],
      problems: 1,
      warnings: 0,
      lessonRequired: false,
      path: '/workshop/circuit',
    }
    await tool(3, {
      name: 'circuit_check',
      circuit: { ...circuit, verdict: 'problems' },
    })
    await tool(4, {
      name: 'circuit_check',
      circuit: { ...circuit, verdict: 'nothing-found', problems: 0 },
    })
    await tool(5, {
      name: 'circuit_check',
      circuit: { ...circuit, verdict: 'refused', refusals: ['mains-voltage'] },
    })
    await tool(6, {
      name: 'circuit_check',
      circuit: {
        ...circuit,
        verdict: null,
        lessonRequired: true,
        path: circuitLessonPaths[0],
      },
    })
    await tool(7, {
      name: 'project_missing',
      missing: { projectId: id(50), lines: [] },
    })
    await tool(8, {
      name: 'project_missing',
      missing: {
        projectId: id(50),
        lines: [
          {
            name: 'Vis M3',
            unit: 'PIECE',
            required: 4,
            available: 5,
            shortage: 0,
            status: 'low',
          },
        ],
      },
    })
    await tool(9, {
      name: 'plan_propose',
      proposal: { projectId: id(50), proposalId: null, pending: 0, refused: 1 },
    })
    expect(
      await screen.findByText(/^L’assistant donne le bon d’impression/),
    ).toBeOnTheScreen()
    expect(screen.getByText(/^Avant le bon d’impression/)).toBeOnTheScreen()
    expect(screen.getByText(/1 chose à corriger/)).toBeOnTheScreen()
    expect(
      screen.getByText(/L’assistant n’a trouvé aucun problème/),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(/^Termine d’abord avec ton adulte/),
    ).toBeOnTheScreen()
    expect(
      screen.getByText('Ce projet n’a pas encore de matériel prévu.'),
    ).toBeOnTheScreen()
    expect(screen.getByText(/stock bas après usage/)).toBeOnTheScreen()
    expect(screen.getByText(/1 étape refusée/)).toBeOnTheScreen()
    // The slip and the check have their screens: no « on the site ».
    expect(screen.queryByRole('button', { name: /, sur le site$/ })).toBeNull()
    expect(
      screen.getAllByRole('button', { name: 'Ouvrir « Vérifier mon schéma »' }),
    ).toHaveLength(3)
    await turn.finish({ content: 'Voilà.' })
    jest.mocked(Linking.openURL).mockClear()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ouvrir le bon d’impression' }),
    )
    expect(
      await screen.findByRole('header', {
        name: 'Les quatre réglages des leçons',
      }),
    ).toBeOnTheScreen()
    expect(Linking.openURL).not.toHaveBeenCalled()
  },
  multiScreen,
)

it(
  'opens « Vérifier mon schéma » of a notice in the app',
  async () => {
    const turn = streamedTurn()
    adultServer({
      [`POST ${conversationPath}/messages`]: turn.route,
      'GET /inventory': { body: { entries: [], hasMore: false } },
    })
    await openAssistant()
    await screen.findByText('Quelle buse ?')
    await ask('Mon schéma ?')
    await turn.start()
    await turn.stream.send({
      type: 'tool',
      id: 'call-1',
      name: 'circuit_check',
      status: 'ok',
      circuit: {
        verdict: 'warnings',
        refusals: [],
        problems: 0,
        warnings: 1,
        lessonRequired: false,
        path: '/workshop/circuit',
      },
    })
    await turn.finish({ content: 'Regarde avec ton adulte.' })
    jest.mocked(Linking.openURL).mockClear()
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Ouvrir « Vérifier mon schéma »',
      }),
    )
    expect(
      await screen.findByRole('header', { name: 'Les pièces' }),
    ).toBeOnTheScreen()
    expect(Linking.openURL).not.toHaveBeenCalled()
  },
  multiScreen,
)

it('opens in the app the card « À valider » of a plan', async () => {
  const turn = streamedTurn()
  const project = { ...robot, id: id(50) }
  const proposal = planProposal(
    51,
    [planStep(52, { title: 'Peindre' })],
    project.id,
  )
  adultServer({
    [`POST ${conversationPath}/messages`]: turn.route,
    [`GET /projects/${project.id}`]: { body: project },
    [`GET /projects/${project.id}/tasks`]: {
      body: { tasks: [], assignees: [] },
    },
    [`GET /projects/${project.id}/materials`]: { body: { entries: [] } },
    [`GET /projects/${project.id}/proposals`]: {
      body: { proposals: [proposal] },
    },
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Un plan ?')
  await turn.start()
  await turn.stream.send({
    type: 'tool',
    id: 'call-1',
    name: 'plan_propose',
    status: 'ok',
    proposal: { projectId: id(50), proposalId: id(51), pending: 1, refused: 0 },
  })
  await turn.finish({ content: 'Voilà le plan.' })
  jest.mocked(Linking.openURL).mockClear()
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Ouvrir le projet' }),
  )
  expect(
    await screen.findByRole('header', { name: 'À valider' }),
  ).toBeOnTheScreen()
  expect(
    screen.getByRole('checkbox', { name: 'Ajouter « Peindre »' }),
  ).toBeOnTheScreen()
  expect(Linking.openURL).not.toHaveBeenCalled()
})

it('tells the daily limit and keeps the question', async () => {
  adultServer({
    [`POST ${conversationPath}/messages`]: apiError('DAILY_LIMIT', 429, {
      limit: 50,
    }),
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Encore une ?')
  expect(
    await screen.findByText(
      'Le plafond quotidien de l’assistant est atteint (50 messages par jour). Il revient demain.',
    ),
  ).toBeOnTheScreen()
  expect(input()).toHaveProp('value', 'Encore une ?')
  expect(sendButton()).toBeEnabled()
})

it('tells a lost network with the notice of the assistant', async () => {
  const calls = adultServer({
    [`POST ${conversationPath}/messages`]: { status: 500 },
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  network.online = false
  await ask('Encore une ?')
  // The error of the question, and of the reads it asked again.
  expect(
    (await screen.findAllByText('Impossible de joindre l’API.')).length,
  ).toBeGreaterThan(0)
  expect(
    await screen.findByText(/^Pas de réseau : l’assistant ne peut ni lire/),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', `${conversationPath}/messages`)).toHaveLength(1)
})

it('leads to the keys of the site when the key of a conversation is gone', async () => {
  adultServer({
    [`POST ${conversationPath}/messages`]: apiError('CREDENTIAL_MISSING', 409),
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Encore une ?')
  expect(
    await screen.findByText(/^La clé de cette conversation n’existe plus/),
  ).toBeOnTheScreen()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Gérer mes clés sur le site' }),
  )
  expect(Linking.openURL).toHaveBeenCalledWith(`${server}/account/assistant`)
})

it('shows a key refused by the provider with the way to the site', async () => {
  adultServer({
    [`GET ${conversationPath}`]: {
      body: conversation([
        question,
        {
          ...answer,
          toolCalls: [],
          status: 'FAILED',
          failure: 'KEY_REFUSED',
          content: '',
        },
      ]),
    },
  })
  await openAssistant()
  expect(
    await screen.findByText(/^Le fournisseur refuse la clé/),
  ).toBeOnTheScreen()
  expect(
    screen.getByRole('button', { name: 'Gérer mes clés sur le site' }),
  ).toBeOnTheScreen()
})

it('cannot write to a conversation whose key was deleted', async () => {
  adultServer({
    [`GET ${conversationPath}`]: {
      body: conversation([question, answer], { credentialId: null }),
    },
  })
  await openAssistant()
  expect(await screen.findByText(/Clé supprimée/)).toBeOnTheScreen()
  await fireEvent.changeText(input(), 'Encore ?')
  expect(sendButton()).toBeDisabled()
  expect(
    screen.getByText(/^La clé de cette conversation n’existe plus/),
  ).toBeOnTheScreen()
})

it('asks for a key on the site when the adult has none', async () => {
  const calls = adultServer({ 'GET /provider-credentials': { body: [] } })
  await openAssistant()
  expect(
    await screen.findByText(
      /^Ajoute d’abord une clé de fournisseur sur le site/,
    ),
  ).toBeOnTheScreen()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Gérer mes clés sur le site' }),
  )
  expect(Linking.openURL).toHaveBeenCalledWith(`${server}/account/assistant`)
  expect(sentTo(calls, 'GET', '/agent/conversations')).toHaveLength(0)
  expect(screen.queryByLabelText('Ta question')).toBeNull()
})

it('tells an assistant the server cannot run', async () => {
  const calls = adultServer({ 'GET /info': info })
  await openAssistant()
  expect(
    await screen.findByText(/^L’assistant est indisponible sur ce serveur/),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', '/provider-credentials')).toHaveLength(0)
  expect(sentTo(calls, 'GET', '/agent/conversations')).toHaveLength(0)
})

it('clears a conversation once confirmed', async () => {
  const calls = adultServer({
    [`DELETE ${conversationPath}`]: { status: 204 },
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await fireEvent.press(screen.getByRole('button', { name: 'Effacer' }))
  expect(
    screen.getByText(/^Effacer cette conversation \? Elle est supprimée/),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }))
  expect(sentTo(calls, 'DELETE', conversationPath)).toHaveLength(0)
  await fireEvent.press(screen.getByRole('button', { name: 'Effacer' }))
  await fireEvent.press(
    screen.getByRole('button', { name: 'Effacer cette conversation' }),
  )
  expect(await screen.findByText('Conversation effacée.')).toBeOnTheScreen()
  expect(sentTo(calls, 'DELETE', conversationPath)).toHaveLength(1)
  expect(screen.queryByText('Quelle buse ?')).toBeNull()
  expect(
    screen.getByRole('radio', { name: 'Nouvelle conversation' }),
  ).toBeChecked()
})

it('tells a failed deletion', async () => {
  adultServer({
    [`DELETE ${conversationPath}`]: apiError('NOT_FOUND', 404),
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await fireEvent.press(screen.getByRole('button', { name: 'Effacer' }))
  await fireEvent.press(
    screen.getByRole('button', { name: 'Effacer cette conversation' }),
  )
  expect(
    await screen.findByText('La ressource est introuvable.'),
  ).toBeOnTheScreen()
})

it('opens an older conversation', async () => {
  adultServer({
    [`GET /agent/conversations/${older}`]: {
      body: conversation([message(6, { role: 'USER', content: 'Hier' })], {
        id: older,
      }),
    },
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await fireEvent.press(conversationChips()[2]!)
  expect(await screen.findByText('Hier')).toBeOnTheScreen()
})

it('tells a failed stop', async () => {
  const turn = streamedTurn()
  adultServer({
    [`POST ${conversationPath}/messages`]: turn.route,
    [`POST ${conversationPath}/stop`]: apiError('NOT_FOUND', 404),
  })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Et la température ?')
  await turn.start()
  await fireEvent.press(stopButton())
  expect(
    await screen.findByText('La ressource est introuvable.'),
  ).toBeOnTheScreen()
  await turn.stream.end()
})

it('cuts the stream when the adult leaves the screen', async () => {
  const turn = streamedTurn()
  adultServer({ [`POST ${conversationPath}/messages`]: turn.route })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Et la température ?')
  await turn.start()
  const aborted = jest.fn()
  const sent = (globalThis.fetch as jest.Mock).mock.calls.find(([url]) =>
    String(url).endsWith('/messages'),
  )![1] as RequestInit
  sent.signal!.addEventListener('abort', aborted)
  await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
  expect(aborted).toHaveBeenCalled()
  expect(
    await screen.findByRole('button', { name: 'Demander à l’assistant' }),
  ).toBeOnTheScreen()
})

it('passes the accessibility audit and speaks English', async () => {
  adultServer({})
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  const [pressables, ...problems] = inaccessibleControls()
  expect(problems).toEqual([])
  expect(pressables).toBeGreaterThan(8)
  await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
  expect(await screen.findByRole('button', { name: 'Send' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Stop' })).toBeOnTheScreen()
  expect(screen.getByText(/^The assistant needs the network/)).toBeOnTheScreen()
})

describe('« Mon compte » of an adult', () => {
  async function openAccount() {
    await render(<App server={server} retry={false} />)
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Mon compte' }),
    )
  }

  it('lists the keys, read only, and leads to the site', async () => {
    adultServer({})
    await openAccount()
    expect(await screen.findByText('Clé de l’atelier')).toBeOnTheScreen()
    expect(screen.getByText('Clé de secours')).toBeOnTheScreen()
    expect(screen.getAllByText(/^Anthropic · Ajoutée le/)).toHaveLength(2)
    expect(
      screen.getByText(
        /^Les clés s’ajoutent, se remplacent et se suppriment sur le site/,
      ),
    ).toBeOnTheScreen()
    // No field takes a key, nor a button changes one.
    expect(screen.queryByLabelText('Clé d’API')).toBeNull()
    expect(
      screen.queryByRole('button', { name: /Remplacer|Supprimer/ }),
    ).toBeNull()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Gérer mes clés sur le site' }),
    )
    expect(Linking.openURL).toHaveBeenCalledWith(`${server}/account/assistant`)
    const [, ...problems] = inaccessibleControls()
    expect(problems).toEqual([])
  })

  it('hides the keys of an adult not yet active', async () => {
    const calls = adultServer({
      'GET /me': { body: { ...parentProfile, status: 'PENDING_APPROVAL' } },
    })
    await openAccount()
    expect(await screen.findByText('Papa')).toBeOnTheScreen()
    expect(screen.queryByText('Assistant : clés de fournisseur')).toBeNull()
    expect(sentTo(calls, 'GET', '/provider-credentials')).toEqual([])
  })

  it('tells an empty vault and a server without keyring', async () => {
    adultServer({
      'GET /info': info,
      'GET /provider-credentials': { body: [] },
    })
    await openAccount()
    expect(await screen.findByText('Aucune clé enregistrée.')).toBeOnTheScreen()
    expect(
      await screen.findByText(/^L’assistant est indisponible sur ce serveur/),
    ).toBeOnTheScreen()
  })
})

it('keeps neither conversation, message nor key on the phone', async () => {
  const background = appState()
  const turn = streamedTurn('Une question secrète ?')
  adultServer({ [`POST ${conversationPath}/messages`]: turn.route })
  await openAssistant()
  await screen.findByText('Quelle buse ?')
  await ask('Une question secrète ?')
  await turn.start()
  await turn.finish({ content: 'Une réponse secrète.' })
  expect(await screen.findByText('Une réponse secrète.')).toBeOnTheScreen()
  // Leaving the screen writes the reads kept: the profile, not the rest.
  await background()
  await waitFor(() => expect(cacheText()).toContain('"profile"'))
  const text = cacheText()
  for (const secret of [
    'Quelle buse',
    'secrète',
    'Clé de l’atelier',
    'agent-conversation',
    'provider-credentials',
  ])
    expect(text).not.toContain(secret)
})

it('gives a child no key, and its own assistant only', async () => {
  const calls = mockApi({
    'GET /info': { body: { ...info.body, aiAvailable: true } },
    'GET /me': { body: profile },
    'GET /me/resume': resume,
    ...homeReads,
    ...accountReads,
  })
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Mon compte' }),
  )
  expect(await screen.findByText('Profil enfant')).toBeOnTheScreen()
  expect(screen.queryByText('Assistant : clés de fournisseur')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Accueil' }))
  // Its screen tells it no parent opened the assistant (childAssistant.test).
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Demander à l’assistant' }),
  )
  expect(
    await screen.findByText(
      'L’assistant n’est pas ouvert pour toi. Demande à ton adulte.',
    ),
  ).toBeOnTheScreen()
  const assistantCalls = calls.filter(({ path }) =>
    /^\/(agent|provider-credentials)/.test(path),
  )
  expect(assistantCalls).toEqual([])
})
