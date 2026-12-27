// @vitest-environment jsdom
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useQuery } from '@tanstack/react-query'
import {
  assistantNoticeVersion as noticeVersion,
  maxParentCodeInput,
} from '@promethee/api-client'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  parent,
  renderWithProviders,
} from '../../test/render'
import { useApiClient } from '../../api'
import { sessionKey } from '../auth/sessionKey'
import { AssistantAction } from './AssistantAction'
import { AssistantSubjectProvider, useDeclareSubject } from './AssistantSubject'
import type { AssistantSubject } from './AssistantSubject'
import { AgentLimitPanel } from './AgentLimitPanel'
import { streamingPoll, streamingPollMs } from '@promethee/api-client'
import type { AgentMessage } from '@promethee/api-client'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const at = '2026-12-25T10:00:00.000Z'
const keyId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f101'
const otherKeyId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f102'
const conversationId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f201'
const userMessageId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f301'
const answerId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f302'
const credential = {
  id: keyId,
  provider: 'ANTHROPIC',
  label: 'Atelier maison',
  createdAt: at,
  verifiedAt: at,
}
const conversation = {
  id: conversationId,
  credentialId: keyId,
  model: 'claude-sonnet-5-6',
  title: null,
  createdAt: at,
  updatedAt: at,
}
const message = (overrides: Record<string, unknown> = {}) => ({
  id: answerId,
  role: 'ASSISTANT',
  content: '',
  status: 'STREAMING',
  failure: null,
  inputTokens: null,
  outputTokens: null,
  createdAt: at,
  ...overrides,
})
const question = message({
  id: userMessageId,
  role: 'USER',
  content: 'Pourquoi mon extrusion est grisée ?',
  status: 'COMPLETE',
})

/** The stream of one turn, written by the test. */
function turnStream() {
  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({
    start: (own) => void (controller = own),
  })
  return {
    response: new Response(body, {
      headers: { 'Content-Type': 'text/event-stream' },
    }),
    send: (event: unknown) =>
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`)),
    close: () => controller.close(),
  }
}

/**
 * The API of the panel: `messages` answers the POST of a message, by a
 * stream or by an error.
 */
function api({
  conversations = [] as unknown[],
  detail = { ...conversation, messages: [] as unknown[] },
  messages,
  credentials = [credential],
  aiAvailable = true,
  routes = {},
}: {
  routes?: Parameters<typeof mockApi>[0]
  conversations?: unknown[]
  detail?: unknown
  messages?: () => Response
  credentials?: unknown[]
  aiAvailable?: boolean
} = {}) {
  const mocked = mockApi({
    'GET /info': { body: { name: 'Prométhée', apiVersion: 1, aiAvailable } },
    'GET /provider-credentials': { body: credentials },
    'GET /agent/conversations': { body: conversations },
    'POST /agent/conversations': { status: 201, body: conversation },
    [`GET /agent/conversations/${conversationId}`]: { body: detail },
    [`POST /agent/conversations/${conversationId}/stop`]: { status: 204 },
    [`DELETE /agent/conversations/${conversationId}`]: { status: 204 },
    'GET /agent/usage': { body: { used: 3, limit: 50 } },
    ...routes,
  })
  const routed = mocked.fetchMock
  // The stream of a message, which the JSON router cannot build.
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/messages') && messages) {
        mocked.calls.push({
          method: 'POST',
          path: `/agent/conversations/${conversationId}/messages`,
          url: new URL(String(input), 'http://localhost'),
          body: JSON.parse(String(init?.body)),
        })
        return Promise.resolve(messages())
      }
      return routed(input, init)
    }),
  )
  return mocked
}

async function openPanel() {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Demander à l’assistant' }),
  )
  return screen.findByRole('dialog', { name: 'Assistant' })
}

describe('AssistantAction', () => {
  it.each([
    ['without a key', { credentials: [] }],
    ['without a keyring key on the server', { aiAvailable: false }],
  ])('leads to the keys page %s', async (_case, options) => {
    api(options)
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    const link = await screen.findByRole('link', {
      name: 'Assistant : ajouter une clé',
    })
    expect(link.getAttribute('href')).toBe('/account/assistant')
    expect(
      screen.queryByRole('button', { name: 'Demander à l’assistant' }),
    ).toBeNull()
  })
})

describe('AssistantPanel', () => {
  it('opens a conversation, streams the answer and stops a turn', async () => {
    let stream = turnStream()
    const stopped = message({
      content: 'Dans FreeCAD, l’outil **Pad**',
      status: 'STOPPED',
    })
    // What REST reads once the turn ended.
    const calls = api({
      messages: () => stream.response,
      detail: { ...conversation, messages: [question, stopped] },
    }).calls
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Projets" />,
    )
    const panel = await openPanel()
    expect(within(panel).getByText('À propos de : Projets')).toBeTruthy()
    expect(
      within(panel).getByText(/Tu parles à un programme, pas à une personne/),
    ).toBeTruthy()
    expect(within(panel).getByText(/N’écris ni ton nom/)).toBeTruthy()
    expect(
      await within(panel).findByText('3 / 50 messages aujourd’hui'),
    ).toBeTruthy()
    const field = within(panel).getByLabelText('Ta question')
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(
      (within(panel).getByLabelText('Clé') as HTMLSelectElement).value,
    ).toBe(keyId)
    expect(
      (within(panel).getByLabelText('Modèle') as HTMLSelectElement).value,
    ).toBe('claude-sonnet-5-6')

    await userEvent.type(field, 'Pourquoi mon extrusion est grisée ?{Enter}')
    await waitFor(() =>
      expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(
        `POST /agent/conversations/${conversationId}/messages`,
      ),
    )
    expect(
      calls.find(
        ({ method, path }) =>
          method === 'POST' && path === '/agent/conversations',
      )?.body,
    ).toEqual({ credentialId: keyId, model: 'claude-sonnet-5-6' })
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    stream.send({ type: 'delta', text: 'Dans FreeCAD, ' })
    stream.send({ type: 'delta', text: 'l’outil **Pad**' })
    const log = within(panel).getByRole('log')
    expect(log.getAttribute('aria-live')).toBe('polite')
    expect(await within(log).findByText('Pad')).toBeTruthy()
    expect(log.getAttribute('aria-busy')).toBe('true')
    expect(within(panel).getByText('en train d’écrire…')).toBeTruthy()
    expect(
      within(log).getByText('Pourquoi mon extrusion est grisée ?'),
    ).toBeTruthy()

    await userEvent.click(
      within(panel).getByRole('button', { name: 'Arrêter' }),
    )
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/stop'))).toBe(true),
    )
    stream.send({
      type: 'end',
      message: message({
        content: 'Dans FreeCAD, l’outil **Pad**',
        status: 'STOPPED',
      }),
    })
    stream.close()
    expect(await within(panel).findByText('Réponse interrompue')).toBeTruthy()
    await waitFor(() => expect(log.getAttribute('aria-busy')).toBe('false'))

    // « Reprendre » asks the assistant to go on.
    stream = turnStream()
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Reprendre' }),
    )
    await waitFor(() =>
      expect(calls.at(-1)?.body).toEqual({
        content: 'Reprends ta réponse là où elle s’est arrêtée.',
      }),
    )
    // A stream cut before its end tells so; the text stays stored.
    stream.close()
    expect(
      await within(panel).findByText(/La connexion a été coupée/),
    ).toBeTruthy()
  })

  it('reads the latest conversation again, with a failure in clear words', async () => {
    api({
      conversations: [{ ...conversation, title: 'Pourquoi' }],
      detail: {
        ...conversation,
        messages: [
          question,
          message({
            content: 'Regarde la colonne',
            status: 'FAILED',
            failure: 'KEY_REFUSED',
          }),
        ],
      },
    })
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    const panel = await openPanel()
    expect(await within(panel).findByText('Regarde la colonne')).toBeTruthy()
    expect(within(panel).getByText(/Le fournisseur refuse la clé/)).toBeTruthy()
    // The conversation keeps its key and model.
    expect(
      (within(panel).getByLabelText('Clé') as HTMLSelectElement).disabled,
    ).toBe(true)
  })

  it('tells the daily limit and clears a conversation on request', async () => {
    const calls = api({
      conversations: [conversation],
      messages: () =>
        Response.json(apiError('DAILY_LIMIT', 429, { limit: 50 }).body, {
          status: 429,
        }),
    }).calls
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    const panel = await openPanel()
    await userEvent.type(within(panel).getByLabelText('Ta question'), 'Encore')
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Envoyer' }),
    )
    expect(
      await within(panel).findByText(
        /plafond quotidien de l’assistant est atteint \(50 messages/,
      ),
    ).toBeTruthy()

    await userEvent.click(
      within(panel).getByRole('button', { name: 'Effacer' }),
    )
    const confirm = await screen.findByRole('dialog', {
      name: 'Effacer cette conversation ?',
    })
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Effacer' }),
    )
    expect(await within(panel).findByText('Conversation effacée.')).toBeTruthy()
    expect(calls.some(({ method }) => method === 'DELETE')).toBe(true)
  })

  it('closes on Escape and gives the focus back', async () => {
    api()
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    await openPanel()
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Assistant' })).toBeNull(),
    )
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Demander à l’assistant' }),
    )
  })
})

describe('AssistantPanel, other states', () => {
  const smallScreen = () =>
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }))

  it('fills the small screen, with a back arrow and a compact action', async () => {
    smallScreen()
    api({ credentials: [] })
    const { unmount } = await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    expect(
      (
        await screen.findByRole('link', {
          name: 'Assistant : ajouter une clé',
        })
      ).textContent,
    ).toBe('')
    unmount()
    api()
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    await openPanel()
    await userEvent.click(
      screen.getByRole('button', { name: 'Fermer l’assistant' }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Assistant' })).toBeNull(),
    )
  })

  it('reads again a turn of another tab, and a conversation whose key is gone', async () => {
    let reads = 0
    api({
      conversations: [conversation],
      routes: {
        [`GET /agent/conversations/${conversationId}`]: () => ({
          body: {
            ...conversation,
            credentialId: null,
            model: 'claude-old',
            messages: [
              question,
              ++reads === 1
                ? // Begun just now in another tab: read again until it ends.
                  message({ createdAt: new Date().toISOString() })
                : message({ content: 'Fini', status: 'COMPLETE' }),
            ],
          },
        }),
      },
    })
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    const panel = await openPanel()
    expect(await within(panel).findByText('…')).toBeTruthy()
    expect(
      await within(panel).findByText('Fini', {}, { timeout: 4000 }),
    ).toBeTruthy()
    const key = within(panel).getByLabelText('Clé') as HTMLSelectElement
    expect(key.value).toBe('')
    expect(within(key).getByText('Clé supprimée')).toBeTruthy()
    const model = within(panel).getByLabelText('Modèle') as HTMLSelectElement
    expect(model.value).toBe('claude-old')
    await userEvent.type(within(panel).getByLabelText('Ta question'), 'Encore')
    expect(
      (
        within(panel).getByRole('button', {
          name: 'Envoyer',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(
      within(panel).queryByRole('button', { name: 'Reprendre' }),
    ).toBeNull()

    // A new conversation goes back to the adult's key.
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Nouvelle conversation' }),
    )
    expect(key.value).toBe(keyId)
    expect(
      within(panel).getByText(/Pose une question sur l’atelier/),
    ).toBeTruthy()
  })

  it('retries the conversations, then the conversation', async () => {
    let lists = 0
    let reads = 0
    api({
      routes: {
        'GET /agent/conversations': () =>
          ++lists === 1
            ? apiError('DATABASE_UNAVAILABLE', 503)
            : { body: [conversation] },
        [`GET /agent/conversations/${conversationId}`]: () =>
          ++reads === 1
            ? apiError('DATABASE_UNAVAILABLE', 503)
            : { body: { ...conversation, messages: [question] } },
      },
    })
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    const panel = await openPanel()
    await userEvent.click(
      await within(panel).findByRole('button', { name: 'Réessayer' }),
    )
    await waitFor(() => expect(reads).toBe(1))
    await userEvent.click(
      await within(panel).findByRole('button', { name: 'Réessayer' }),
    )
    expect(
      await within(panel).findByText('Pourquoi mon extrusion est grisée ?'),
    ).toBeTruthy()
  })

  it('keeps the question when the conversation cannot open, on the chosen model', async () => {
    const second = { ...credential, id: otherKeyId, label: 'Atelier bis' }
    const calls = api({
      credentials: [credential, second],
      routes: {
        'POST /agent/conversations': apiError('CREDENTIAL_MISSING', 409),
      },
    }).calls
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    const panel = await openPanel()
    const field = within(panel).getByLabelText('Ta question')
    // Enter on an empty field sends nothing.
    await userEvent.type(field, '{Enter}')
    await userEvent.selectOptions(
      within(panel).getByLabelText('Modèle'),
      'claude-haiku-5-5',
    )
    await userEvent.selectOptions(
      within(panel).getByLabelText('Clé'),
      otherKeyId,
    )
    await userEvent.type(field, 'Bonjour{Enter}')
    expect(
      await within(panel).findByText(
        /La clé de cette conversation n’existe plus/,
      ),
    ).toBeTruthy()
    expect((field as HTMLTextAreaElement).value).toBe('Bonjour')
    expect(
      calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
    ).toEqual([{ credentialId: otherKeyId, model: 'claude-haiku-5-5' }])
  })

  it('tells a stop or a clearing that fails, and a clearing cancelled', async () => {
    const stream = turnStream()
    api({
      conversations: [conversation],
      detail: { ...conversation, messages: [question, message()] },
      messages: () => stream.response,
      routes: {
        [`POST /agent/conversations/${conversationId}/stop`]: apiError(
          'DATABASE_UNAVAILABLE',
          503,
        ),
        [`DELETE /agent/conversations/${conversationId}`]: apiError(
          'DATABASE_UNAVAILABLE',
          503,
        ),
      },
    })
    await renderWithProviders(
      <AssistantAction userId={parent.id} context="Accueil" />,
    )
    const panel = await openPanel()
    const field = await within(panel).findByLabelText('Ta question')
    await userEvent.type(field, 'Encore{Enter}')
    // A text typed while the server answers stays in the field.
    await userEvent.type(field, ' et puis')
    stream.send({
      type: 'start',
      userMessage: { ...question, id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f303' },
      assistantMessage: message({ id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f304' }),
    })
    const stop = within(panel).getByRole('button', { name: 'Arrêter' })
    await waitFor(() =>
      expect((field as HTMLTextAreaElement).value).toBe('Encore et puis'),
    )
    await waitFor(() =>
      expect((stop as HTMLButtonElement).disabled).toBe(false),
    )
    await userEvent.click(stop)
    expect(
      await within(panel).findByText('La base est indisponible.'),
    ).toBeTruthy()
    stream.send({
      type: 'end',
      message: message({
        id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f304',
        content: 'Fin',
        status: 'COMPLETE',
      }),
    })
    stream.close()
    await waitFor(() =>
      expect(
        (
          within(panel).getByRole('button', {
            name: 'Effacer',
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    )
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Effacer' }),
    )
    await screen.findByRole('dialog', { name: 'Effacer cette conversation ?' })
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Effacer cette conversation ?' }),
      ).toBeNull(),
    )
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Effacer' }),
    )
    await userEvent.click(
      within(
        await screen.findByRole('dialog', {
          name: 'Effacer cette conversation ?',
        }),
      ).getByRole('button', { name: 'Annuler' }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Effacer cette conversation ?' }),
      ).toBeNull(),
    )
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Effacer' }),
    )
    await userEvent.click(
      within(
        await screen.findByRole('dialog', {
          name: 'Effacer cette conversation ?',
        }),
      ).getByRole('button', { name: 'Effacer' }),
    )
    await waitFor(() =>
      expect(
        within(panel).getAllByText('La base est indisponible.'),
      ).toHaveLength(1),
    )
    expect(within(panel).queryByText('Conversation effacée.')).toBeNull()
  })
})

// Bug: a message left STREAMING was read again every 2 s for good.
describe('streamingPoll', () => {
  it('reads again a recent turn of another tab only', () => {
    const now = Date.parse(at)
    const typed = (...messages: unknown[]) => messages as AgentMessage[]
    expect(streamingPoll(typed(question, message()), now)).toBe(2000)
    expect(
      streamingPoll(typed(question, message()), now + streamingPollMs),
    ).toBe(false)
    expect(
      streamingPoll(typed(question, message({ status: 'COMPLETE' })), now),
    ).toBe(false)
  })
})

describe('AgentLimitPanel', () => {
  it('shows and saves the operator’s daily limit', async () => {
    const calls = mockApi({
      'GET /settings/agent': { body: { dailyMessages: 50 } },
      'PUT /settings/agent': ({ body }) => ({ body }),
    }).calls
    await renderWithProviders(<AgentLimitPanel userId={parent.id} />)
    const field = await screen.findByLabelText(
      'Messages par jour et par adulte',
    )
    expect((field as HTMLInputElement).value).toBe('50')
    await userEvent.clear(field)
    await userEvent.type(field, '20')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(
      await screen.findByText('Plafond enregistré : 20 messages par jour.'),
    ).toBeTruthy()
    expect(calls.at(-1)?.body).toEqual({ dailyMessages: 20 })
    await userEvent.clear(field)
    expect(
      (screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })

  it('retries its reading, tells the saving and a failure', async () => {
    let reads = 0
    const saving = deferred<{ status: number; body: unknown }>()
    mockApi({
      'GET /settings/agent': () =>
        ++reads === 1
          ? apiError('DATABASE_UNAVAILABLE', 503)
          : { body: { dailyMessages: 50 } },
      'PUT /settings/agent': () => saving.promise,
    })
    await renderWithProviders(<AgentLimitPanel userId={parent.id} />)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Réessayer' }),
    )
    await screen.findByLabelText('Messages par jour et par adulte')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(
      await screen.findByRole('button', { name: 'Enregistrement…' }),
    ).toBeTruthy()
    saving.resolve(apiError('DATABASE_UNAVAILABLE', 503))
    expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  })
})

describe('assistant tools', () => {
  it('tells the tools of an answer and the chips the API computed', async () => {
    const stream = turnStream()
    const projectId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f401'
    const answer = message({
      content: 'Il te manque un pont en H.',
      status: 'COMPLETE',
      toolCalls: [
        { name: 'project_missing', status: 'ok', size: 300 },
        { name: 'inventory_search', status: 'refused', size: 30 },
        { name: 'unknown', status: 'error', size: 0 },
      ],
    })
    const calls = api({
      messages: () => stream.response,
      detail: { ...conversation, messages: [question, answer] },
    }).calls
    function ProjectShown({ subject }: { subject: AssistantSubject | null }) {
      useDeclareSubject(subject)
      return null
    }
    await renderWithProviders(
      <AssistantSubjectProvider>
        <ProjectShown
          subject={{
            context: { kind: 'project', projectId },
            label: 'Construire notre robot',
          }}
        />
        <AssistantAction userId={parent.id} context="Projets" />
      </AssistantSubjectProvider>,
    )
    const panel = await openPanel()
    // The subtitle names the project shown, not the destination.
    expect(
      within(panel).getByText('À propos de : Projet · Construire notre robot'),
    ).toBeTruthy()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Il me faut quoi ?{Enter}',
    )
    await waitFor(() =>
      expect(
        calls.find(({ path }) => path.endsWith('/messages'))?.body,
      ).toEqual({
        content: 'Il me faut quoi ?',
        context: { kind: 'project', projectId },
      }),
    )
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    stream.send({
      type: 'tool',
      id: 'c1',
      name: 'project_missing',
      status: 'running',
    })
    const log = within(panel).getByRole('log')
    expect(
      await within(log).findByText('Compare le matériel à l’inventaire…'),
    ).toBeTruthy()
    stream.send({
      type: 'tool',
      id: 'c1',
      name: 'project_missing',
      status: 'ok',
      missing: {
        projectId,
        lines: [
          {
            name: 'Moteur CC avec réducteur',
            unit: 'PIECE',
            required: 2,
            available: 4,
            shortage: 0,
            status: 'ok',
          },
          {
            name: 'Batterie',
            unit: 'PIECE',
            required: 1,
            available: 2,
            shortage: 0,
            status: 'low',
          },
          {
            name: 'Pont en H L298N',
            unit: 'PIECE',
            required: 1,
            available: 0,
            shortage: 1,
            status: 'short',
          },
        ],
      },
    })
    const list = await within(log).findByRole('list', {
      name: 'Matériel du projet, comparé à l’inventaire',
    })
    const lines = within(list).getAllByRole('listitem')
    expect(lines).toHaveLength(3)
    expect(within(lines[0]!).getByText('déjà dans ton inventaire')).toBeTruthy()
    expect(within(lines[1]!).getByText(/stock bas après usage/)).toBeTruthy()
    expect(within(lines[2]!).getByText('il te manque')).toBeTruthy()
    expect(within(lines[2]!).getByText(/manque 1 pièce/)).toBeTruthy()
    stream.send({ type: 'tool', id: 'c2', name: 'unknown', status: 'error' })
    stream.send({ type: 'end', message: answer })
    stream.close()
    // Once read again by REST, the calls come from the stored message; the
    // chips stay, from the stream.
    expect(
      await within(log).findByText('A comparé le matériel à l’inventaire'),
    ).toBeTruthy()
    expect(within(log).getByText('Lecture refusée : l’inventaire')).toBeTruthy()
    expect(
      within(log).getByText('Lecture impossible : un outil inconnu'),
    ).toBeTruthy()
    expect(within(log).getByText('Pont en H L298N')).toBeTruthy()
  })

  it('tells a project without materials, and the destination elsewhere', async () => {
    const stream = turnStream()
    const { calls } = api({ messages: () => stream.response })
    await renderWithProviders(
      <AssistantSubjectProvider>
        <AssistantAction userId={parent.id} context="Bibliothèque" />
      </AssistantSubjectProvider>,
    )
    const panel = await openPanel()
    expect(within(panel).getByText('À propos de : Bibliothèque')).toBeTruthy()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Il manque quoi ?{Enter}',
    )
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/messages'))).toBe(true),
    )
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    stream.send({
      type: 'tool',
      id: 'c1',
      name: 'project_missing',
      status: 'ok',
      missing: { projectId: conversationId, lines: [] },
    })
    expect(
      await within(panel).findByText(
        'Ce projet n’a pas encore de matériel prévu.',
      ),
    ).toBeTruthy()
    stream.close()
  })

  it('sends a proposal of steps to the card « À valider », and tells the refused ones', async () => {
    const stream = turnStream()
    const { calls } = api({ messages: () => stream.response })
    await renderWithProviders(
      <AssistantSubjectProvider>
        <AssistantAction userId={parent.id} context="Bibliothèque" />
      </AssistantSubjectProvider>,
    )
    const panel = await openPanel()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Un plan pour la veilleuse ?{Enter}',
    )
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/messages'))).toBe(true),
    )
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    stream.send({
      type: 'tool',
      id: 'c1',
      name: 'plan_propose',
      status: 'ok',
      proposal: {
        projectId: conversationId,
        proposalId: conversationId,
        pending: 2,
        refused: 1,
      },
    })
    expect(
      await within(panel).findByText(
        '2 étapes attendent dans la carte « À valider » du projet. Rien n’est ajouté sans un clic.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).getByText(
        '1 étape refusée par l’atelier. Parles-en avec ton adulte.',
      ),
    ).toBeTruthy()
    expect(
      within(panel)
        .getByRole('link', { name: 'Ouvrir le projet' })
        .getAttribute('href'),
    ).toBe(`/projects/${conversationId}`)
    // Every step refused: nothing waits, no link.
    stream.send({
      type: 'tool',
      id: 'c2',
      name: 'plan_propose',
      status: 'ok',
      proposal: {
        projectId: conversationId,
        proposalId: null,
        pending: 0,
        refused: 2,
      },
    })
    expect(
      await within(panel).findByText(
        '2 étapes refusées par l’atelier. Parles-en avec ton adulte.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).getAllByRole('link', { name: 'Ouvrir le projet' }),
    ).toHaveLength(1)
    stream.close()
  })

  it('links the form of a template the assistant suggested, renders nothing', async () => {
    const stream = turnStream()
    const { calls } = api({ messages: () => stream.response })
    await renderWithProviders(
      <AssistantSubjectProvider>
        <AssistantAction userId={parent.id} context="Bibliothèque" />
      </AssistantSubjectProvider>,
    )
    const panel = await openPanel()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Une boîte pour mes LED ?{Enter}',
    )
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/messages'))).toBe(true),
    )
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    stream.send({
      type: 'tool',
      id: 'c1',
      name: 'stl_template_suggest',
      status: 'ok',
      template: {
        slug: 'box-with-lid',
        path: '/library/templates/box-with-lid?inner_length=70',
      },
    })
    expect(
      await within(panel).findByText(
        'L’assistant propose des réglages de gabarit 3D. Rien n’est fabriqué : tu les vérifies dans le formulaire et tu lances le rendu toi-même.',
      ),
    ).toBeTruthy()
    expect(
      within(panel)
        .getByRole('link', { name: 'Ouvrir le gabarit' })
        .getAttribute('href'),
    ).toBe('/library/templates/box-with-lid?inner_length=70')
    stream.close()
  })

  it('links the print slip, or the lesson first, and starts nothing', async () => {
    const stream = turnStream()
    const { calls } = api({ messages: () => stream.response })
    await renderWithProviders(
      <AssistantSubjectProvider>
        <AssistantAction userId={parent.id} context="Bibliothèque" />
      </AssistantSubjectProvider>,
    )
    const panel = await openPanel()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Comment j’imprime mon support ?{Enter}',
    )
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/messages'))).toBe(true),
    )
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    const slip = '/library/3b1f6c2e-8d4a-4f0b-9a1c-000000000001/print'
    stream.send({
      type: 'tool',
      id: 'c1',
      name: 'slip_prepare',
      status: 'ok',
      print: { lessonRequired: false, path: slip },
    })
    stream.send({
      type: 'tool',
      id: 'c2',
      name: 'slip_prepare',
      status: 'ok',
      print: {
        lessonRequired: true,
        path: '/paths/3d-printer-start/modules/my-own-print/lessons/slice-calibration-cube',
      },
    })
    expect(
      await within(panel).findByText(
        'L’assistant donne le bon d’impression. Rien n’est envoyé à l’imprimante : lis-le avec ton adulte, c’est lui qui lance l’impression.',
      ),
    ).toBeTruthy()
    expect(
      within(panel)
        .getByRole('link', { name: 'Ouvrir le bon d’impression' })
        .getAttribute('href'),
    ).toBe(slip)
    expect(
      within(panel)
        .getByRole('link', { name: 'Ouvrir la leçon' })
        .getAttribute('href'),
    ).toBe(
      '/paths/3d-printer-start/modules/my-own-print/lessons/slice-calibration-cube',
    )
    stream.close()
  })

  it('shows the check of a diagram with its words, the lesson or the page', async () => {
    const stream = turnStream()
    const { calls } = api({ messages: () => stream.response })
    await renderWithProviders(
      <AssistantSubjectProvider>
        <AssistantAction userId={parent.id} context="Inventaire" />
      </AssistantSubjectProvider>,
    )
    const panel = await openPanel()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Tu vérifies mon schéma ?{Enter}',
    )
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/messages'))).toBe(true),
    )
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    const lesson =
      '/paths/electronics/modules/first-circuits/lessons/led-polarity'
    const notice = (circuit: object, id: string) =>
      stream.send({
        type: 'tool',
        id,
        name: 'circuit_check',
        status: 'ok',
        circuit: {
          verdict: null,
          refusals: [],
          problems: 0,
          warnings: 0,
          lessonRequired: false,
          path: '/workshop/circuit',
          ...circuit,
        },
      })
    notice({ verdict: 'problems', problems: 2, warnings: 1 }, 'c1')
    notice({ verdict: 'nothing-found' }, 'c2')
    notice({ verdict: 'refused', refusals: ['lipo'] }, 'c3')
    notice({ lessonRequired: true, path: lesson }, 'c4')
    expect(
      await within(panel).findByText(
        'L’assistant a vérifié le schéma : 2 choses à corriger, 1 point à regarder.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).getByText(
        'L’assistant n’a trouvé aucun problème dans le schéma. Ce n’est pas une garantie : montre ton montage à ton adulte avant de le brancher.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).getByText(/^Ce schéma utilise une batterie LiPo\./),
    ).toBeTruthy()
    expect(
      within(panel).getAllByText(
        'L’outil a vérifié le schéma, pas ton montage.',
      ),
    ).toHaveLength(3)
    expect(
      within(panel)
        .getAllByRole('link', { name: 'Ouvrir « Vérifier mon schéma »' })
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/workshop/circuit', '/workshop/circuit', '/workshop/circuit'])
    expect(
      within(panel)
        .getAllByRole('link', {
          name: 'Ouvrir la leçon « Orienter une LED en simulation »',
        })
        .map((link) => link.getAttribute('href')),
    ).toEqual([lesson])
    // The lessons first: the missing one linked.
    expect(
      within(panel).getByText(
        /Termine d’abord avec ton adulte les leçons « Orienter une LED en simulation », « Les règles de sécurité électrique » et « Faire marcher la carte sur piles », et réussis leur quiz/,
      ),
    ).toBeTruthy()
    expect(
      within(panel)
        .getByRole('link', { name: 'Ouvrir la leçon qui manque' })
        .getAttribute('href'),
    ).toBe(lesson)
    // The rule if something heats, in every notice, LESSON_REQUIRED too.
    expect(
      within(panel).getAllByText(
        /ne touche plus rien, éloigne-toi et appelle l’adulte\. Le liquide d’une pile qui coule/,
      ),
    ).toHaveLength(4)
    const lessonNotice = within(panel)
      .getByRole('link', { name: 'Ouvrir la leçon qui manque' })
      .closest('[role="status"]')!.parentElement!
    expect(
      within(lessonNotice).getByText(
        'Si une pièce, les piles ou leurs fils deviennent chauds, sentent bizarre ou fument, ou si une pile a coulé (poudre blanche, liquide, pile gonflée) : ne touche plus rien, éloigne-toi et appelle l’adulte. Le liquide d’une pile qui coule brûle la peau et les yeux. On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute.',
      ),
    ).toBeTruthy()
    // The simulators, never for a refused diagram.
    expect(
      within(panel).getAllByRole('link', { name: /Ouvrir CircuitJS/ }),
    ).toHaveLength(2)
    stream.close()
  })
})

describe('assistant subject', () => {
  it('declares nothing outside its provider, and forgets the page left', async () => {
    const subject = {
      context: {
        kind: 'lesson' as const,
        courseSlug: 'freecad',
        moduleSlug: 'discovery',
        lessonSlug: 'first-sketch',
      },
      label: 'Premier croquis',
    }
    function Shown() {
      useDeclareSubject(subject)
      return null
    }
    function Page() {
      const [shown, setShown] = useState(true)
      return (
        <>
          {shown && <Shown />}
          <button onClick={() => setShown(false)}>Quitter la leçon</button>
        </>
      )
    }
    api()
    // Without the provider (a child's session), declaring does nothing.
    await renderWithProviders(<Shown />)
    cleanup()
    await renderWithProviders(
      <AssistantSubjectProvider>
        <Page />
        <AssistantAction userId={parent.id} context="Parcours" />
      </AssistantSubjectProvider>,
    )
    const panel = await openPanel()
    expect(
      within(panel).getByText('À propos de : Leçon · Premier croquis'),
    ).toBeTruthy()
    await userEvent.click(
      screen.getByRole('button', { name: 'Quitter la leçon', hidden: true }),
    )
    expect(
      await within(panel).findByText('À propos de : Parcours'),
    ).toBeTruthy()
  })
})

/** The header of a child: its profile tells the panel its assistant. */
function ChildHeader() {
  const client = useApiClient()
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => client.getProfile(signal),
  })
  if (!session.data) return null
  return (
    <AssistantAction
      userId={learner.id}
      context="Accueil"
      learner={session.data.assistant ?? null}
    />
  )
}

const withAdult = { mode: 'WITH_ADULT', assented: true, noticeVersion }
const alone = { mode: 'AUTONOMOUS', assented: true, noticeVersion }

/** The API of a child: its profile, read again after each change. */
function childApi({
  assistant = () => withAdult as unknown,
  ...options
}: Parameters<typeof api>[0] & { assistant?: () => unknown } = {}) {
  return api({
    ...options,
    routes: {
      'GET /me': () => ({ body: { ...learner, assistant: assistant() } }),
      'GET /agent/usage': { body: { used: 3, limit: 30 } },
      ...options.routes,
    },
  })
}

const session = { ...conversation, model: 'claude-haiku-5-5', current: true }
const ended =
  'La séance s’arrête ici. Ce n’est pas de ta faute. Va voir ton adulte : tu pourras reprendre plus tard.'

describe('AssistantPanel for a child', () => {
  it('shows a card, with no field, while no parent opened it', async () => {
    const { calls } = childApi({ assistant: () => null })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    expect(
      within(panel).getByText(
        'Tu parles à un programme, pas à une personne. Il peut se tromper. Ton adulte peut relire cette conversation.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).getByText(
        'L’assistant n’est pas ouvert pour toi. Demande à ton adulte.',
      ),
    ).toBeTruthy()
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
    expect(within(panel).queryByLabelText('Clé')).toBeNull()
    expect(within(panel).queryByRole('log')).toBeNull()
    expect(calls.some(({ path }) => path.startsWith('/agent'))).toBe(false)
    expect(calls.some(({ path }) => path === '/provider-credentials')).toBe(
      false,
    )
  })

  it('stays hidden from a child without a keyring key on the server', async () => {
    const { calls } = childApi({ aiAvailable: false })
    await renderWithProviders(<ChildHeader />)
    await waitFor(() =>
      expect(calls.map(({ path }) => path)).toEqual(
        expect.arrayContaining(['/me', '/info']),
      ),
    )
    await new Promise((done) => setTimeout(done, 20))
    expect(
      screen.queryByRole('button', { name: 'Demander à l’assistant' }),
    ).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('asks the child’s agreement, then the parent code', async () => {
    let assented = false
    let refused = true
    const { calls } = childApi({
      assistant: () => ({ ...withAdult, assented }),
      routes: {
        'POST /me/assistant/assent': () => {
          if (refused) {
            refused = false
            return apiError('NOTICE_OUTDATED', 409)
          }
          assented = true
          return { status: 204 }
        },
      },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    expect(within(panel).getByText('Avant de commencer')).toBeTruthy()
    expect(
      within(panel).getByText(
        'L’assistant est un programme, pas une personne. Il peut se tromper.',
      ),
    ).toBeTruthy()
    const agree = within(panel).getByRole('button', {
      name: 'J’ai compris, je suis d’accord',
    })
    await userEvent.click(agree)
    expect(
      await within(panel).findByText(/Le texte d’information a changé/),
    ).toBeTruthy()
    await userEvent.click(agree)
    expect(
      await within(panel).findByText(
        'Demande à ton adulte de taper son code parent.',
      ),
    ).toBeTruthy()
    expect(
      calls.find(({ path }) => path === '/me/assistant/assent')?.body,
    ).toEqual({ noticeVersion })
  })

  it('asks the parent code of an 8-year-old whose grant was stored AUTONOMOUS', async () => {
    // The API gives the mode it works in now (A3): WITH_ADULT before 9.
    childApi({
      routes: {
        'GET /me': () => ({
          body: { ...learner, age: 8, assistant: withAdult },
        }),
      },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    expect(await within(panel).findByLabelText(/^Code parent/)).toBeTruthy()
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
  })

  it('opens a session with the parent code, then asks it again once closed', async () => {
    let stream = turnStream()
    let closed = false
    let stored: unknown[] = []
    const { calls } = childApi({
      messages: () =>
        closed
          ? Response.json(
              { error: { code: 'SESSION_CLOSED' } },
              { status: 409 },
            )
          : stream.response,
      routes: {
        [`GET /agent/conversations/${conversationId}`]: () => ({
          body: { ...session, messages: stored },
        }),
        'POST /agent/conversations': ({ body }) =>
          (body as { parentCode?: string }).parentCode === '24681357'
            ? { status: 201, body: session }
            : apiError('PARENT_CODE_INVALID', 403),
      },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    const code = await within(panel).findByLabelText(/^Code parent/)
    expect(code.getAttribute('type')).toBe('password')
    expect(code.getAttribute('inputmode')).toBe('numeric')
    expect(code.getAttribute('autocomplete')).toBe('off')
    expect(code.getAttribute('maxlength')).toBe(String(maxParentCodeInput))
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
    const start = within(panel).getByRole('button', {
      name: 'Commencer la séance',
    })
    expect(start).toHaveProperty('disabled', true)
    await userEvent.type(code, '11111111')
    await userEvent.click(start)
    expect(
      await within(panel).findByText(/Ce code parent n’est pas le bon/),
    ).toBeTruthy()
    expect((code as HTMLInputElement).value).toBe('')
    await userEvent.type(code, '24681357')
    await userEvent.click(start)

    const field = await within(panel).findByLabelText('Ta question')
    expect(field.getAttribute('maxlength')).toBe('1000')
    expect(within(panel).queryByLabelText('Clé')).toBeNull()
    expect(within(panel).queryByLabelText('Modèle')).toBeNull()
    expect(within(panel).queryByRole('button', { name: 'Effacer' })).toBeNull()
    expect(
      within(panel).getByRole('button', { name: 'Nouvelle séance' }),
    ).toBeTruthy()
    expect(
      await within(panel).findByText('3 / 30 messages aujourd’hui'),
    ).toBeTruthy()
    expect(within(panel).getByText(/N’écris ni ton nom/)).toBeTruthy()

    await userEvent.type(field, 'Comment on lime le bois ?{Enter}')
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/messages'))).toBe(true),
    )
    stream.send({
      type: 'start',
      userMessage: { ...question, content: 'Comment on lime le bois ?' },
      assistantMessage: message(),
    })
    const answered = message({
      content: 'Dans quel sens ?',
      status: 'COMPLETE',
    })
    stored = [question, answered]
    stream.send({ type: 'end', message: answered })
    stream.close()
    expect(await within(panel).findByText('Dans quel sens ?')).toBeTruthy()

    closed = true
    stream = turnStream()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Et ensuite ?{Enter}',
    )
    expect(await within(panel).findByText(ended)).toBeTruthy()
    expect(within(panel).getByLabelText(/^Code parent/)).toBeTruthy()
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
  })

  it('asks the code for a session of an earlier sign-in', async () => {
    childApi({
      conversations: [{ id: conversationId, updatedAt: at }],
      detail: { ...session, current: false, messages: [question] },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    expect(
      await within(panel).findByText(
        'Demande à ton adulte de taper son code parent.',
      ),
    ).toBeTruthy()
    expect(within(panel).getByText(ended)).toBeTruthy()
  })

  it('stops the session alone when the API refuses the next message', async () => {
    childApi({
      assistant: () => alone,
      conversations: [{ id: conversationId, updatedAt: at }],
      detail: { ...session, messages: [question] },
      messages: () =>
        Response.json({ error: { code: 'SESSION_CLOSED' } }, { status: 409 }),
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    await userEvent.type(
      await within(panel).findByLabelText('Ta question'),
      'Et ensuite ?{Enter}',
    )
    expect(await within(panel).findByText(ended)).toBeTruthy()
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Nouvelle séance' }),
    )
    expect(await within(panel).findByLabelText('Ta question')).toBeTruthy()
  })

  it('sends the child to its adult when the key is missing', async () => {
    childApi({
      assistant: () => alone,
      routes: {
        'POST /agent/conversations': () => apiError('CREDENTIAL_MISSING', 409),
      },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    await userEvent.type(
      await within(panel).findByLabelText('Ta question'),
      'Bonjour{Enter}',
    )
    expect(
      await within(panel).findByText(
        'Ton adulte doit rouvrir l’assistant pour toi.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).queryByText(/Ouvre une nouvelle conversation/),
    ).toBeNull()
  })

  it('replaces the text so far by a fixed answer at the end', async () => {
    const stream = turnStream()
    childApi({
      assistant: () => alone,
      conversations: [{ id: conversationId, updatedAt: at }],
      detail: { ...session, messages: [question] },
      messages: () => stream.response,
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    await userEvent.type(
      await within(panel).findByLabelText('Ta question'),
      'Je peux brancher ?{Enter}',
    )
    stream.send({
      type: 'start',
      userMessage: { ...question, id: userMessageId, content: 'Je peux ?' },
      assistantMessage: message(),
    })
    stream.send({ type: 'delta', text: 'Oui, vas-y.' })
    expect(await within(panel).findByText('Oui, vas-y.')).toBeTruthy()
    stream.send({
      type: 'end',
      message: message({
        content: 'Demande à ton adulte avant de le faire.',
        status: 'COMPLETE',
      }),
    })
    expect(
      await within(panel).findByText('Demande à ton adulte avant de le faire.'),
    ).toBeTruthy()
    // Gone before the stream even closes.
    expect(within(panel).queryByText('Oui, vas-y.')).toBeNull()
    stream.close()
  })

  it.each([
    ['locked', { assistant: () => null }],
    [
      'asking its agreement',
      { assistant: () => ({ ...withAdult, assented: false }) },
    ],
    ['asking the parent code', {}],
    [
      'stopped',
      {
        assistant: () => alone,
        conversations: [{ id: conversationId, updatedAt: at }],
        detail: { ...session, current: false, messages: [question] },
      },
    ],
  ])('keeps the help links in sight while %s', async (_state, options) => {
    childApi(options)
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    expect(
      await within(panel).findByRole('link', { name: 'Urgences' }),
    ).toBeTruthy()
    expect(
      within(panel).getByRole('link', { name: 'IA et données' }),
    ).toBeTruthy()
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
  })

  it('starts alone at the first message, and shows the card once closed', async () => {
    const stream = turnStream()
    let assistant: unknown = alone
    const { calls } = childApi({
      assistant: () => assistant,
      messages: () => stream.response,
      detail: { ...session, messages: [] },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    expect(
      await within(panel).findByText(/Pose une question sur ce que tu fais/),
    ).toBeTruthy()
    expect(
      within(panel).getByRole('button', { name: 'Nouvelle séance' }),
    ).toHaveProperty('disabled', true)
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Pourquoi ça colle ?{Enter}',
    )
    await waitFor(() =>
      expect(calls.some(({ path }) => path.endsWith('/messages'))).toBe(true),
    )
    expect(
      calls.find(
        ({ method, path }) =>
          method === 'POST' && path === '/agent/conversations',
      )?.body,
    ).toEqual({})
    assistant = null
    stream.send({
      type: 'start',
      userMessage: question,
      assistantMessage: message(),
    })
    stream.send({
      type: 'end',
      message: message({ status: 'FAILED', failure: 'ACCESS_LOST' }),
    })
    stream.close()
    expect(
      await within(panel).findByText(
        'L’assistant a été fermé pour toi : la réponse s’est arrêtée.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).getByText(
        'L’assistant n’est pas ouvert pour toi. Demande à ton adulte.',
      ),
    ).toBeTruthy()
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
  })

  it('opens a new session alone from a current one', async () => {
    childApi({
      assistant: () => alone,
      conversations: [{ id: conversationId, updatedAt: at }],
      detail: { ...session, messages: [question] },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    expect(
      await within(panel).findByText('Pourquoi mon extrusion est grisée ?'),
    ).toBeTruthy()
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Nouvelle séance' }),
    )
    expect(
      await within(panel).findByText(/Pose une question sur ce que tu fais/),
    ).toBeTruthy()
    expect(document.activeElement).toBe(
      within(panel).getByLabelText('Ta question'),
    )
  })

  it('writes in a new session once the shown one ended', async () => {
    const { calls } = childApi({
      assistant: () => alone,
      conversations: [{ id: conversationId, updatedAt: at }],
      detail: { ...session, current: false, messages: [question] },
      messages: () => turnStream().response,
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    // The session stays readable; the field gives way to a new session.
    await within(panel).findByText('Pourquoi mon extrusion est grisée ?')
    expect(within(panel).getByText(ended)).toBeTruthy()
    expect(within(panel).queryByLabelText('Ta question')).toBeNull()
    expect(within(panel).queryByLabelText(/^Code parent/)).toBeNull()
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Nouvelle séance' }),
    )
    expect(within(panel).queryByText(ended)).toBeNull()
    await userEvent.type(
      within(panel).getByLabelText('Ta question'),
      'Encore une question{Enter}',
    )
    await waitFor(() =>
      expect(
        calls.find(
          ({ method, path }) =>
            method === 'POST' && path === '/agent/conversations',
        )?.body,
      ).toEqual({}),
    )
  })

  it('shows the card when a message is refused for a closed right', async () => {
    let assistant: unknown = alone
    childApi({
      assistant: () => assistant,
      routes: {
        'POST /agent/conversations': () => {
          assistant = null
          return apiError('PRIVILEGE_REQUIRED', 403)
        },
      },
    })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    await userEvent.type(
      await within(panel).findByLabelText('Ta question'),
      'Bonjour{Enter}',
    )
    expect(
      await within(panel).findByText(
        'L’assistant a été fermé pour toi : la réponse s’est arrêtée.',
      ),
    ).toBeTruthy()
  })

  it('leads to the help pages and closes the panel', async () => {
    childApi({ assistant: () => null })
    await renderWithProviders(<ChildHeader />)
    const panel = await openPanel()
    const emergency = within(panel).getByRole('link', { name: 'Urgences' })
    expect(emergency.getAttribute('href')).toBe('/help/emergency')
    expect(
      within(panel)
        .getByRole('link', { name: 'IA et données' })
        .getAttribute('href'),
    ).toBe('/help/ai-and-data')
    await userEvent.click(emergency)
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Assistant' })).toBeNull(),
    )
  })
})
