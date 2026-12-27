import { AccessibilityInfo, Linking } from 'react-native'
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { MutationCache, QueryCache } from '@tanstack/react-query'
import {
  assistantNoticeVersion,
  circuitLessonPaths,
  maxParentCodeInput,
  printLessonPaths,
  workshopPrivilegeCodes,
} from '@promethee/api-client'
import { App } from './App'
import {
  apiError,
  homeReads,
  info,
  learning,
  mockApi,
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
import { appState, pullToRefresh } from './test/screen'
import { id } from './test/workshop'

/**
 * The child's assistant on Android (mobile slice M3; ADR 0006, T5): the
 * guards of the site's panel, the API deciding and the screen showing.
 */

const conversationId = id(30)
const conversationPath = `/agent/conversations/${conversationId}`
/** The parent code the adult types on the child's phone. */
const parentCode = '24681357'

const question = message(1, {
  role: 'USER',
  content: 'Pourquoi mon extrusion est grisée ?',
})

type Mode = 'WITH_ADULT' | 'AUTONOMOUS'
const granted = (mode: Mode, assented = true) => ({
  mode,
  assented,
  noticeVersion: assistantNoticeVersion,
})

/** What the server holds for the child, changed by the tests. */
const state = {
  assistant: null as ReturnType<typeof granted> | null,
  conversations: [] as { id: string; updatedAt: string }[],
  /** Messages of the session; `current` false once the API closed it. */
  messages: [] as object[],
  current: true,
  online: true,
}

beforeEach(() => {
  secureStore.clear()
  storeSession()
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  Object.assign(state, {
    assistant: null,
    conversations: [],
    messages: [],
    current: true,
    online: true,
  })
})

afterEach(() => jest.restoreAllMocks())

/** The profile of the child, with its assistant when a parent opened it. */
const childProfile = () => ({
  ...profile,
  privileges: [
    ...workshopPrivilegeCodes,
    ...(state.assistant?.assented ? ['ai.chat'] : []),
  ],
  ...(state.assistant && { assistant: state.assistant }),
})

const session = () => ({
  id: conversationId,
  credentialId: id(20),
  model: 'claude-haiku-5-5',
  createdAt: at,
  updatedAt: at,
  current: state.current,
})

/** The workshop of a child; without network, every request fails. */
function childServer(routes: Record<string, Reply | ((sent: Sent) => Reply)>) {
  const all: Record<string, Reply | ((sent: Sent) => Reply)> = {
    'GET /info': { body: { ...info.body, aiAvailable: true } },
    'GET /me': () => ({ body: childProfile() }),
    'GET /me/resume': resume,
    ...homeReads,
    'GET /agent/conversations': () => ({ body: state.conversations }),
    [`GET ${conversationPath}`]: () => ({
      body: { ...session(), messages: state.messages },
    }),
    'GET /agent/usage': { body: { used: 3, limit: 30 } },
    ...routes,
  }
  return mockApi(
    Object.fromEntries(
      Object.entries(all).map(([route, reply]) => [
        route,
        (sent: Sent) => {
          if (!state.online) throw new TypeError('Network request failed')
          return typeof reply === 'function' ? reply(sent) : reply
        },
      ]),
    ),
  )
}

/** A turn that streams, the server storing it as it ends. */
const streamedTurn = (text: string) =>
  streamed((...messages) => {
    state.messages = [...state.messages, ...messages]
  }, text)

/** A session the API opens: listed, current, and stored by its turns. */
const opened = (): Reply => {
  state.conversations = [{ id: conversationId, updatedAt: at }]
  return { status: 201, body: session() }
}

async function openAssistant() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Demander à l’assistant' }),
  )
}

const transparency =
  'Tu parles à un programme, pas à une personne. Il peut se tromper. Ton adulte peut relire cette conversation.'
const locked = 'L’assistant n’est pas ouvert pour toi. Demande à ton adulte.'
const closedNow = 'L’assistant a été fermé pour toi : la réponse s’est arrêtée.'
const ended =
  'La séance s’arrête ici. Ce n’est pas de ta faute. Va voir ton adulte : tu pourras reprendre plus tard.'
const input = () => screen.getByLabelText('Ta question')
const codeField = () => screen.getByLabelText('Code parent')
const startButton = () =>
  screen.getByRole('button', { name: 'Commencer la séance' })

async function ask(text: string) {
  await fireEvent.changeText(input(), text)
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer' }))
}

async function typeCode(code: string) {
  await fireEvent.changeText(codeField(), code)
  await fireEvent.press(startButton())
}

it('shows a card, with no field and no request to the assistant, while no parent opened it', async () => {
  const calls = childServer({})
  await openAssistant()
  expect(await screen.findByText(locked)).toBeOnTheScreen()
  expect(screen.getByText(transparency)).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Urgences' })).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
  expect(screen.queryByLabelText('Code parent')).toBeNull()
  expect(screen.queryByText('Clé')).toBeNull()
  expect(
    calls.filter(({ path }) => /^\/(agent|provider-credentials)/.test(path)),
  ).toEqual([])
  // The profile was read again as the screen opened: the API decides.
  expect(sentTo(calls, 'GET', '/me').length).toBeGreaterThan(1)
})

it('tells a server without assistant in the words of a child', async () => {
  const calls = childServer({ 'GET /info': info })
  await openAssistant()
  expect(
    await screen.findByText(
      'L’assistant n’est pas disponible pour l’instant. Demande à ton adulte.',
    ),
  ).toBeOnTheScreen()
  expect(screen.queryByText(/sur ce serveur/)).toBeNull()
  expect(calls.filter(({ path }) => path.startsWith('/agent'))).toEqual([])
})

it('asks the child’s agreement to the notice of the site, then the parent code', async () => {
  state.assistant = granted('WITH_ADULT', false)
  let refused = true
  const calls = childServer({
    'POST /me/assistant/assent': () => {
      if (refused) {
        refused = false
        return apiError('NOTICE_OUTDATED', 409)
      }
      state.assistant = granted('WITH_ADULT')
      return { status: 204 }
    },
  })
  await openAssistant()
  expect(await screen.findByText('Avant de commencer')).toBeOnTheScreen()
  expect(
    screen.getByText(
      'L’assistant est un programme, pas une personne. Il peut se tromper.',
    ),
  ).toBeOnTheScreen()
  // Nothing of the assistant is read before the agreement.
  expect(calls.filter(({ path }) => path.startsWith('/agent'))).toEqual([])
  const agree = screen.getByRole('button', {
    name: 'J’ai compris, je suis d’accord',
  })
  await fireEvent.press(agree)
  expect(
    await screen.findByText(/Le texte d’information a changé/),
  ).toBeOnTheScreen()
  await fireEvent.press(agree)
  expect(
    await screen.findByText('Demande à ton adulte de taper son code parent.'),
  ).toBeOnTheScreen()
  expect(
    sentTo(calls, 'POST', '/me/assistant/assent').map(({ body }) => body),
  ).toEqual([
    { noticeVersion: assistantNoticeVersion },
    { noticeVersion: assistantNoticeVersion },
  ])
  expect(screen.queryByLabelText('Ta question')).toBeNull()
})

it('opens a session with the parent code, which it keeps nowhere', async () => {
  state.assistant = granted('WITH_ADULT')
  const background = appState()
  const seen: string[] = []
  const watch = (event: unknown) => {
    const { query, mutation } = event as {
      query?: { state: unknown; queryKey: unknown }
      mutation?: { state: unknown }
    }
    seen.push(JSON.stringify([query?.queryKey, query?.state, mutation?.state]))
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
  const calls = childServer({
    'POST /agent/conversations': ({ body }) =>
      (body as { parentCode?: string }).parentCode === parentCode
        ? opened()
        : apiError('PARENT_CODE_INVALID', 403),
  })
  await openAssistant()
  await screen.findByText('Demande à ton adulte de taper son code parent.')
  // Hidden, numeric, out of the autofill and the suggestions.
  expect(codeField()).toHaveProp('secureTextEntry', true)
  expect(codeField()).toHaveProp('keyboardType', 'number-pad')
  expect(codeField()).toHaveProp('autoComplete', 'off')
  expect(codeField()).toHaveProp('importantForAutofill', 'no')
  expect(codeField()).toHaveProp('autoCorrect', false)
  expect(codeField()).toHaveProp('maxLength', maxParentCodeInput)
  expect(startButton()).toBeDisabled()
  expect(screen.queryByLabelText('Ta question')).toBeNull()

  await typeCode('11111111')
  expect(
    await screen.findByText(/Ce code parent n’est pas le bon/),
  ).toBeOnTheScreen()
  // Emptied as soon as it is sent.
  expect(codeField()).toHaveProp('value', '')
  await typeCode(parentCode)
  expect(await screen.findByLabelText('Ta question')).toHaveProp(
    'maxLength',
    1000,
  )
  expect(
    sentTo(calls, 'POST', '/agent/conversations').map(({ body }) => body),
  ).toEqual([{ parentCode: '11111111' }, { parentCode }])
  expect(screen.queryByLabelText('Code parent')).toBeNull()
  expect(screen.queryByText('Clé')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Effacer' })).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Nouvelle séance' }),
  ).toBeOnTheScreen()
  expect(
    await screen.findByText('3 / 30 messages aujourd’hui'),
  ).toBeOnTheScreen()
  expect(screen.getByText(/N’écris ni ton nom/)).toBeOnTheScreen()

  // Neither a query, nor a mutation, nor the phone kept the code.
  await background()
  await waitFor(() => expect(cacheText()).toContain('"profile"'))
  expect(seen.length).toBeGreaterThan(0)
  for (const text of [...seen, cacheText(), ...secureStore.values()]) {
    expect(text).not.toContain(parentCode)
    expect(text).not.toContain('11111111')
  }
})

it.each([
  ['TOO_MANY_ATTEMPTS', 429, /^Trop de tentatives/],
  ['PARENT_CODE_UNSET', 409, /^Ton adulte n’a pas encore choisi/],
])(
  'tells a session refused (%s) and lets the adult try again',
  async (code, status, text) => {
    state.assistant = granted('WITH_ADULT')
    childServer({ 'POST /agent/conversations': apiError(code, status) })
    await openAssistant()
    await screen.findByLabelText('Code parent')
    await typeCode(parentCode)
    expect(await screen.findByText(text)).toBeOnTheScreen()
    expect(codeField()).toHaveProp('value', '')
    expect(screen.queryByLabelText('Ta question')).toBeNull()
  },
)

it('asks the code for a session of an earlier sign-in, never written to', async () => {
  state.assistant = granted('WITH_ADULT')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  state.current = false
  childServer({})
  await openAssistant()
  expect(
    await screen.findByText('Demande à ton adulte de taper son code parent.'),
  ).toBeOnTheScreen()
  expect(screen.getByText(ended)).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
})

it('starts alone at the first message and streams the answer, then gives it the focus', async () => {
  state.assistant = granted('AUTONOMOUS')
  const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent')
  const turn = streamedTurn('Pourquoi ça colle ?')
  const calls = childServer({
    'POST /agent/conversations': opened,
    [`POST ${conversationPath}/messages`]: turn.route,
  })
  await openAssistant()
  expect(
    await screen.findByText(/^Pose une question sur ce que tu fais/),
  ).toBeOnTheScreen()
  expect(screen.queryByLabelText('Code parent')).toBeNull()
  expect(screen.getByRole('button', { name: 'Nouvelle séance' })).toBeDisabled()
  await ask('Pourquoi ça colle ?')
  expect(sentTo(calls, 'POST', '/agent/conversations')[0]!.body).toEqual({})
  expect(
    sentTo(calls, 'POST', `${conversationPath}/messages`)[0]!.body,
  ).toEqual({ content: 'Pourquoi ça colle ?' })
  await turn.start()
  expect(screen.getByText('en train d’écrire…')).toBeOnTheScreen()
  await turn.stream.send({ type: 'delta', text: 'Quelle colle ' })
  await turn.stream.send({ type: 'delta', text: 'utilises-tu ?' })
  await pieces()
  expect(screen.getByText('Quelle colle utilises-tu ?')).toBeOnTheScreen()
  await turn.finish({ content: 'Quelle colle utilises-tu ?' })
  await waitFor(() =>
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus'),
  )
  expect(screen.queryByText('en train d’écrire…')).toBeNull()
})

it('shows the fixed answer unchanged, in place of the text so far, then ends the session', async () => {
  state.assistant = granted('AUTONOMOUS')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  const fixed =
    'S’il y a de la fumée ou du feu, sors d’abord de la pièce. Puis va voir ton adulte maintenant. Si tu ne peux pas lui en parler, quelle que soit la raison, appelle le 119 : c’est gratuit, quelqu’un t’écoute. Les autres numéros sont sur la page [Urgences](/help/emergency).'
  const turn = streamedTurn('Ça fume !')
  childServer({ [`POST ${conversationPath}/messages`]: turn.route })
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  await ask('Ça fume !')
  await turn.start()
  await turn.stream.send({ type: 'delta', text: 'Oui, vas-y.' })
  await pieces()
  expect(screen.getByText('Oui, vas-y.')).toBeOnTheScreen()
  // The API closed the session with its fixed answer.
  state.current = false
  await turn.finish({ content: fixed })
  expect(
    await screen.findByText(
      'S’il y a de la fumée ou du feu, sors d’abord de la pièce. Puis va voir ton adulte maintenant. Si tu ne peux pas lui en parler, quelle que soit la raison, appelle le 119 : c’est gratuit, quelqu’un t’écoute. Les autres numéros sont sur la page Urgences.',
    ),
  ).toBeOnTheScreen()
  expect(screen.queryByText('Oui, vas-y.')).toBeNull()
  expect(await screen.findByText(ended)).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
  // Its link opens the emergency page of the app, which needs no network.
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ouvrir le lien : Urgences' }),
  )
  expect(
    await screen.findByText('Va voir ton adulte maintenant.'),
  ).toBeOnTheScreen()
  expect(Linking.openURL).not.toHaveBeenCalled()
})

it('opens a new session alone once the API ended the one shown', async () => {
  state.assistant = granted('AUTONOMOUS')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  const calls = childServer({
    [`POST ${conversationPath}/messages`]: apiError('SESSION_CLOSED', 409),
    'POST /agent/conversations': () => apiError('CREDENTIAL_MISSING', 409),
  })
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  await ask('Et ensuite ?')
  expect(await screen.findByText(ended)).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Nouvelle séance' }))
  await ask('Encore une question')
  // A key gone is the adult's to fix, in the child's words.
  expect(
    await screen.findByText('Ton adulte doit rouvrir l’assistant pour toi.'),
  ).toBeOnTheScreen()
  expect(
    screen.queryByRole('button', { name: 'Gérer mes clés sur le site' }),
  ).toBeNull()
  expect(sentTo(calls, 'POST', '/agent/conversations')[0]!.body).toEqual({})
})

it('asks the parent code again once the API ended a session WITH_ADULT', async () => {
  state.assistant = granted('WITH_ADULT')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  childServer({
    [`POST ${conversationPath}/messages`]: apiError('SESSION_CLOSED', 409),
  })
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  await ask('Et ensuite ?')
  expect(await screen.findByLabelText('Code parent')).toBeOnTheScreen()
  expect(screen.getByText(ended)).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
})

it('tells the daily limit of the child and keeps the question', async () => {
  state.assistant = granted('AUTONOMOUS')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  childServer({
    [`POST ${conversationPath}/messages`]: apiError('DAILY_LIMIT', 429, {
      limit: 30,
    }),
  })
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  await ask('Encore une ?')
  expect(
    await screen.findByText(
      'Le plafond quotidien de l’assistant est atteint (30 messages par jour). Il revient demain.',
    ),
  ).toBeOnTheScreen()
  expect(input()).toHaveProp('value', 'Encore une ?')
})

it('stops the flow when the parent closes the assistant, shows the card and refuses the next turn', async () => {
  state.assistant = granted('AUTONOMOUS')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  const turn = streamedTurn('Et la suite ?')
  childServer({ [`POST ${conversationPath}/messages`]: turn.route })
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  await ask('Et la suite ?')
  await turn.start()
  await turn.stream.send({ type: 'delta', text: 'Regarde ' })
  // The parent withdrew the right: the API cut the flow.
  state.assistant = null
  await turn.finish({
    content: 'Regarde ',
    status: 'STOPPED',
    failure: 'ACCESS_LOST',
  })
  expect(await screen.findByText(closedNow)).toBeOnTheScreen()
  expect(await screen.findByText(locked)).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
  expect(screen.queryByText('Regarde')).toBeNull()
})

it('shows the card when the API refuses a message for a closed right', async () => {
  state.assistant = granted('AUTONOMOUS')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  childServer({
    [`POST ${conversationPath}/messages`]: () => {
      state.assistant = null
      return apiError('PRIVILEGE_REQUIRED', 403, { privilege: 'ai.chat' })
    },
  })
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  await ask('Bonjour')
  expect(await screen.findByText(closedNow)).toBeOnTheScreen()
  expect(await screen.findByText(locked)).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
})

it('reads the state again back in the foreground', async () => {
  const comeBack = appState()
  state.assistant = granted('AUTONOMOUS')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  childServer({})
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  state.assistant = null
  await comeBack()
  expect(await screen.findByText(locked)).toBeOnTheScreen()
  expect(screen.queryByText('Pourquoi mon extrusion est grisée ?')).toBeNull()
})

it('opens in the app the lesson a tool asks first, and tells the refusals as the site', async () => {
  state.assistant = granted('AUTONOMOUS')
  state.conversations = [{ id: conversationId, updatedAt: at }]
  state.messages = [question]
  const lesson = printLessonPaths[0]!
  const turn = streamedTurn('Je peux imprimer ?')
  childServer({
    [`POST ${conversationPath}/messages`]: turn.route,
    'GET /paths/my-first-print': { body: learning.course },
    'GET /artifacts': { body: learning.artifacts },
    [`GET ${lesson}`]: { body: learning.lesson },
    [`GET ${lesson}/exercise`]: {
      body: { ...learning.exercise, result: null },
    },
    [`GET ${lesson}/bookmark`]: { body: { step: null, furthestStep: null } },
    [`GET ${lesson}/completion`]: { body: { completedAt: null } },
    [`GET ${lesson}/quiz`]: { body: null },
    [`GET ${lesson}/realization`]: { body: { realization: null } },
  })
  await openAssistant()
  await screen.findByText('Pourquoi mon extrusion est grisée ?')
  await ask('Je peux imprimer ?')
  await turn.start()
  const tool = (n: number, fields: object) =>
    turn.stream.send({ type: 'tool', id: `call-${n}`, status: 'ok', ...fields })
  await tool(1, {
    name: 'slip_prepare',
    print: { lessonRequired: true, path: lesson },
  })
  await tool(2, {
    name: 'circuit_check',
    circuit: {
      verdict: 'refused',
      refusals: ['mains-voltage'],
      problems: 0,
      warnings: 0,
      lessonRequired: false,
      path: '/workshop/circuit',
    },
  })
  await tool(3, {
    name: 'circuit_check',
    circuit: {
      verdict: null,
      refusals: [],
      problems: 0,
      warnings: 0,
      lessonRequired: true,
      path: circuitLessonPaths[0],
    },
  })
  await turn.finish({ content: 'Fais d’abord la leçon.' })
  expect(await screen.findByText('Fais d’abord la leçon.')).toBeOnTheScreen()
  // The conduct of the lessons, word for word, with the fixed refusal.
  expect(
    screen.getAllByText(/ne touche plus rien, éloigne-toi et appelle l’adulte/)
      .length,
  ).toBeGreaterThan(0)
  expect(
    screen.getByRole('button', { name: 'Ouvrir la leçon qui manque' }),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Ouvrir la leçon' }))
  expect(await screen.findByText('Première esquisse')).toBeOnTheScreen()
  expect(Linking.openURL).not.toHaveBeenCalled()
})

it('is unavailable offline, with a message', async () => {
  state.assistant = granted('AUTONOMOUS')
  const calls = childServer({})
  await render(<App server={server} retry={false} />)
  const entry = await screen.findByRole('button', {
    name: 'Demander à l’assistant',
  })
  state.online = false
  await fireEvent.press(entry)
  expect(
    await screen.findByText(/^Pas de réseau : l’assistant ne peut ni lire/),
  ).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
  expect(screen.queryByText(locked)).toBeNull()
  expect(calls.filter(({ path }) => path.startsWith('/agent'))).toEqual([])
  // Back online, the screen reads the server, then the profile, again on
  // request.
  state.online = true
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByLabelText('Ta question')).toBeOnTheScreen()
})

it('shows nothing of the assistant while the profile cannot be read again', async () => {
  state.assistant = granted('AUTONOMOUS')
  let profileOnline = true
  childServer({
    'GET /me': () => {
      if (!profileOnline) throw new TypeError('Network request failed')
      return { body: childProfile() }
    },
  })
  await render(<App server={server} retry={false} />)
  const entry = await screen.findByRole('button', {
    name: 'Demander à l’assistant',
  })
  profileOnline = false
  await fireEvent.press(entry)
  expect(
    await screen.findByText('Impossible de joindre l’API.'),
  ).toBeOnTheScreen()
  expect(screen.queryByLabelText('Ta question')).toBeNull()
  expect(screen.queryByText(locked)).toBeNull()
  profileOnline = true
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByLabelText('Ta question')).toBeOnTheScreen()
})

it('keeps nothing of the child’s assistant on the phone', async () => {
  const background = appState()
  state.assistant = granted('WITH_ADULT')
  const turn = streamedTurn('Ma question secrète ?')
  childServer({
    'POST /agent/conversations': opened,
    [`POST ${conversationPath}/messages`]: turn.route,
  })
  await openAssistant()
  await screen.findByLabelText('Code parent')
  await typeCode(parentCode)
  await ask('Ma question secrète ?')
  await turn.start()
  await turn.finish({ content: 'Une réponse secrète.' })
  expect(await screen.findByText('Une réponse secrète.')).toBeOnTheScreen()
  await background()
  await waitFor(() => expect(cacheText()).toContain('"profile"'))
  const text = cacheText()
  expect(text).toContain('Louve')
  for (const secret of [
    'secrète',
    parentCode,
    'assented',
    assistantNoticeVersion,
    'WITH_ADULT',
    'ai.chat',
    '"assistant"',
    'agent-conversation',
    conversationId,
  ])
    expect(text).not.toContain(secret)
})

it('reads the state again when the page is pulled down', async () => {
  const calls = childServer({})
  await openAssistant()
  expect(await screen.findByText(locked)).toBeOnTheScreen()
  const reads = sentTo(calls, 'GET', '/me').length
  state.assistant = granted('AUTONOMOUS')
  await pullToRefresh()
  expect(await screen.findByLabelText('Ta question')).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', '/me').length).toBe(reads + 1)
  expect(screen.queryByText(locked)).toBeNull()
})

it('gives the emergency page from the home of a child', async () => {
  const calls = childServer({})
  await render(<App server={server} retry={false} />)
  await fireEvent.press(await screen.findByRole('button', { name: 'Urgences' }))
  expect(await screen.findByText('Tout de suite')).toBeOnTheScreen()
  expect(calls.filter(({ path }) => path.startsWith('/agent'))).toEqual([])
})

it.each([
  [
    'fr',
    /^Appeler le 119/,
    'Cet appareil ne peut pas appeler. Va voir un adulte, ou prends un téléphone et compose le 119.',
    /^Écrire au 114/,
    'Cet appareil ne peut pas envoyer de SMS. Va voir un adulte, ou prends un téléphone et envoie un SMS au 114.',
  ],
  [
    'en',
    /^Call 119/,
    'This device cannot make calls. Go to an adult, or take a phone and dial 119.',
    /^Text 114/,
    'This device cannot send texts. Go to an adult, or take a phone and text 114.',
  ],
])(
  'tells a device that cannot call or text the number to dial (%s)',
  async (language, call, callFailed, text, textFailed) => {
    jest.mocked(Linking.openURL).mockRejectedValue(new Error('no telephony'))
    childServer({})
    await openAssistant()
    await screen.findByText(locked)
    if (language === 'en')
      await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
    await fireEvent.press(
      await screen.findByRole('button', {
        name: language === 'en' ? 'Emergencies' : 'Urgences',
      }),
    )
    await fireEvent.press(await screen.findByRole('button', { name: call }))
    expect(await screen.findByText(callFailed)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: text }))
    expect(await screen.findByText(textFailed)).toBeOnTheScreen()
    expect(screen.queryByText(callFailed)).toBeNull()
    expect(Linking.openURL).toHaveBeenCalledWith('sms:114')
  },
)

it('gives the help pages in the app, and the numbers to the phone', async () => {
  childServer({})
  await openAssistant()
  await screen.findByText(locked)
  await fireEvent.press(screen.getByRole('button', { name: 'Urgences' }))
  expect(await screen.findByText('Tout de suite')).toBeOnTheScreen()
  const numbers = screen
    .getAllByRole('button')
    .map((button) => button.props.accessibilityLabel as string)
    .filter((label) => /^(Appeler|Écrire) /.test(label))
  // The order of the site (A7).
  expect(numbers.map((label) => label.match(/\d+/)![0])).toEqual([
    '18',
    '15',
    '112',
    '114',
    '119',
    '3114',
  ])
  await fireEvent.press(screen.getByRole('button', { name: /^Écrire au 114/ }))
  expect(Linking.openURL).toHaveBeenCalledWith('sms:114')
  await fireEvent.press(screen.getByRole('button', { name: /^Appeler le 119/ }))
  expect(Linking.openURL).toHaveBeenCalledWith('tel:119')
  const [, ...problems] = inaccessibleControls()
  expect(problems).toEqual([])
  await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
  await fireEvent.press(
    await screen.findByRole('button', { name: 'IA et données' }),
  )
  expect(
    await screen.findByText('Une IA, chez un seul fournisseur'),
  ).toBeOnTheScreen()
})

it('passes the accessibility audit at each state and speaks English', async () => {
  state.assistant = granted('WITH_ADULT', false)
  childServer({
    'POST /me/assistant/assent': () => {
      state.assistant = granted('WITH_ADULT')
      return { status: 204 }
    },
    'POST /agent/conversations': opened,
  })
  await openAssistant()
  await screen.findByText('Avant de commencer')
  expect(inaccessibleControls().slice(1)).toEqual([])
  await fireEvent.press(
    screen.getByRole('button', { name: 'J’ai compris, je suis d’accord' }),
  )
  await screen.findByLabelText('Code parent')
  expect(inaccessibleControls().slice(1)).toEqual([])
  await typeCode(parentCode)
  await screen.findByLabelText('Ta question')
  expect(inaccessibleControls().slice(1)).toEqual([])
  await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
  expect(await screen.findByRole('button', { name: 'Send' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'New session' })).toBeOnTheScreen()
  expect(
    screen.getByText(
      'You are talking to a program, not a person. It can be wrong. Your adult can read this conversation again.',
    ),
  ).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Emergencies' })).toBeOnTheScreen()
})
