import {
  memo,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Ref } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ApiError,
  agentConversationKey,
  agentConversationsKey,
  agentModels,
  agentUsageKey,
  defaultAgentModel,
  errorCode,
  maxAgentMessageLength,
} from '@promethee/api-client'
import type {
  AgentConversation,
  AgentConversationDetail,
  AgentMessage,
  AgentModel,
  ProviderCredential,
} from '@promethee/api-client'
import { deadline, streamTimeoutMs } from '../api'
import { SiteKeysButton } from '../assistant/KeysPanel'
import { Markdown, MessageLinks } from '../assistant/Markdown'
import {
  useAiAvailable,
  useConversation,
  useConversations,
  useCredentials,
  useUsage,
} from '../assistant/queries'
import {
  ToolCalls,
  ToolNotices,
  withToolEvent,
} from '../assistant/ToolActivity'
import type { LiveTools } from '../assistant/ToolActivity'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  Field,
  Message,
  Panel,
  QueryState,
  Text,
} from '../components/ui'
import type { ViewRef } from '../components/ui'
import { useExclusive } from '../exclusive'
import { focusDelayMs } from '../learning/LessonQuiz'
import type { Learner } from '../learning/queries'
import { Network } from '../network'
import { labelText, radius, space, usePalette } from '../theme'

/** A refusal or a failure of the screen, told by its translation key. */
type Problem = { code: string; params?: Record<string, unknown> }

const problemOf = (error: unknown): Problem => ({
  code: `errors:${errorCode(error)}`,
  params: error instanceof ApiError ? error.params : undefined,
})

/** Errors whose cure is a key, typed on the site. */
const keyProblems = new Set(['errors:CREDENTIAL_MISSING'])

/**
 * Longest wait before the pieces of text reach the screen: a render per
 * piece would slow a phone, a render every 100 ms still reads as a flow.
 */
export const pieceDelayMs = 100

/**
 * The messages with `changed` put in place, or added at the end: a read
 * of REST may already hold them.
 */
function upsert(messages: AgentMessage[], ...changed: AgentMessage[]) {
  const next = messages.map(
    (message) => changed.find(({ id }) => id === message.id) ?? message,
  )
  for (const message of changed)
    if (!messages.some(({ id }) => id === message.id)) next.push(message)
  return next
}

/**
 * A message. The words of a bubble are one stop for TalkBack, the role
 * first; its buttons follow. Only the message that streams renders again
 * at each piece.
 */
const MessageBubble = memo(function MessageBubble({
  message,
  live,
  resumable,
  onResume,
  server,
  ref,
}: {
  message: AgentMessage
  /** The tools of the answer, as its stream told them. */
  live?: LiveTools
  resumable: boolean
  onResume: () => void
  server: string
  ref?: Ref<ViewRef>
}) {
  const { t } = useTranslation(['assistant', 'mobile'])
  const palette = usePalette()
  const mine = message.role === 'USER'
  const ended = message.status === 'STOPPED' || message.status === 'FAILED'
  // Once stored, the message tells its calls; while it streams, the stream.
  const calls = message.toolCalls.length
    ? message.toolCalls
    : (live?.calls ?? [])
  const waiting = !mine && message.status === 'STREAMING' && !message.content
  return (
    <View
      style={{
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: mine ? '88%' : '100%',
        gap: space(2),
      }}
    >
      {!mine && <ToolCalls calls={calls} />}
      <View
        ref={ref}
        accessible
        style={{
          gap: space(1),
          paddingHorizontal: space(4),
          paddingVertical: space(3),
          borderRadius: radius.card,
          backgroundColor: mine ? palette.raised : palette.panel,
          borderWidth: 1,
          borderColor: palette.outline,
        }}
      >
        <Text style={{ ...labelText, color: palette.muted, fontSize: 13 }}>
          {t(mine ? 'you' : 'assistant')}
        </Text>
        {mine ? (
          <Body>{message.content}</Body>
        ) : (
          <Markdown source={waiting ? '…' : message.content} />
        )}
        {!mine && ended && (
          <>
            {message.failure && (
              <Text style={{ color: palette.warning, fontSize: 14 }}>
                {t(`failure_${message.failure}`)}
              </Text>
            )}
            <Text style={{ ...labelText, color: palette.muted, fontSize: 13 }}>
              {t('interrupted')}
            </Text>
          </>
        )}
      </View>
      {!mine && <MessageLinks source={message.content} server={server} />}
      {live && <ToolNotices live={live} server={server} />}
      {!mine && message.failure === 'KEY_REFUSED' && (
        <SiteKeysButton server={server} />
      )}
      {resumable && (
        <Button variant="outlined" label={t('resume')} onPress={onResume} />
      )}
    </View>
  )
})

/**
 * The adult's assistant (ADR 0006, T3 and T4; ADR 0004 amended), a full
 * screen in place of the site's panel: the latest conversations, a new
 * one with its key and its model, the answer as a stream read with
 * `fetch` (expo/fetch, installed as the global fetch by Expo SDK 58), the
 * button « Arrêter », and REST after a cut or back in the foreground.
 * Nothing of it is kept on the phone: the assistant needs the network.
 * Keys are typed on the site only.
 */
export function AssistantScreen({
  learner,
  server,
}: {
  learner: Learner
  server: string
}) {
  const { t } = useTranslation(['assistant', 'accounts', 'mobile'])
  const available = useAiAvailable(learner)
  const keys = useCredentials(learner, available.data === true)
  const network = useContext(Network)!
  const offline = useSyncExternalStore(network.subscribe, network.isOffline)
  return (
    <>
      <Panel>
        <Body muted>{t('transparency')}</Body>
        {offline ? (
          <Message tone="warning">{t('mobile:assistantOffline')}</Message>
        ) : (
          <Body muted>{t('mobile:assistantNetwork')}</Body>
        )}
      </Panel>
      <QueryState query={available} loadingText={t('mobile:loading')} />
      {available.data === false && (
        <Panel>
          <Message tone="warning" live={false}>
            {t('accounts:grantUnavailable')}
          </Message>
        </Panel>
      )}
      {available.data && (
        <QueryState query={keys} loadingText={t('accounts:keysLoading')} />
      )}
      {available.data && keys.data?.length === 0 && (
        <Panel>
          <Body>{t('mobile:assistantNoKey')}</Body>
          <SiteKeysButton server={server} />
        </Panel>
      )}
      {available.data && Boolean(keys.data?.length) && (
        <Conversation learner={learner} keys={keys.data!} server={server} />
      )}
    </>
  )
}

function Conversation({
  learner,
  keys,
  server,
}: {
  learner: Learner
  keys: readonly ProviderCredential[]
  server: string
}) {
  const { t } = useTranslation(['assistant', 'mobile', 'common', 'errors'])
  const { client, userId } = learner
  const queryClient = useQueryClient()
  const palette = usePalette()
  /** The conversation shown: undefined picks the latest, null a new one. */
  const [chosen, setChosen] = useState<string | null | undefined>(undefined)
  const [draft, setDraft] = useState('')
  const [credentialId, setCredentialId] = useState('')
  const [model, setModel] = useState<AgentModel>(defaultAgentModel)
  /** The text of the turn under way, as it streams. */
  const [streaming, setStreaming] = useState<{
    id: string | null
    text: string
  } | null>(null)
  /** The tools of the answers of this visit, by message. */
  const [live, setLive] = useState<Record<string, LiveTools>>({})
  const [problem, setProblem] = useState<Problem | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [clearing, setClearing] = useState(false)
  /** The answer TalkBack reads once its turn ends. */
  const [focusId, setFocusId] = useState<string | null>(null)
  const answerRef = useRef<ViewRef>(null)
  const focusTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** Leaving the screen cuts the stream: the server stops the turn. */
  const leave = useRef(new AbortController())
  useEffect(() => {
    const controller = leave.current
    return () => {
      controller.abort()
      clearTimeout(focusTimer.current)
      clearTimeout(pieceTimer.current)
    }
  }, [])

  const conversations = useConversations(learner)
  const current =
    chosen === undefined ? (conversations.data?.[0]?.id ?? null) : chosen
  const detail = useConversation(learner, current, Boolean(streaming))
  const usage = useUsage(learner)
  const conversation = current ? detail.data : undefined
  const loading = Boolean(current) && detail.isPending
  const keyValue = conversation
    ? (conversation.credentialId ?? '')
    : ((credentialId || keys[0]?.id) ?? '')

  // The answer is read once, whole, when its turn ends: TalkBack takes it
  // with the focus. The pieces are never announced one by one.
  useEffect(() => {
    if (!focusId || !answerRef.current) return
    const target = answerRef.current
    clearTimeout(focusTimer.current)
    focusTimer.current = setTimeout(
      () => AccessibilityInfo.sendAccessibilityEvent(target, 'focus'),
      focusDelayMs,
    )
    setFocusId(null)
  })

  // The pieces of text go to the screen together, every 100 ms at most.
  const pendingText = useRef('')
  const pieceTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pieceQueued = useRef(false)
  const showPending = () => {
    clearTimeout(pieceTimer.current)
    pieceQueued.current = false
    const piece = pendingText.current
    pendingText.current = ''
    if (piece)
      setStreaming((state) => state && { ...state, text: state.text + piece })
  }

  const detailKey = (id: string) => agentConversationKey(userId, id)
  const patch = (
    id: string,
    change: (messages: AgentMessage[]) => AgentMessage[],
  ) =>
    queryClient.setQueryData<AgentConversationDetail>(
      detailKey(id),
      (data) => data && { ...data, messages: change(data.messages) },
    )

  /** A conversation just opened becomes the one shown, still empty. */
  function adopt(created: AgentConversation) {
    queryClient.setQueryData(detailKey(created.id), {
      ...created,
      messages: [],
    })
    setChosen(created.id)
    return created.id
  }

  /** The conversation of the turn under way, once it exists. */
  const turnConversation = useRef<string | null>(null)
  /** The answer of the turn under way, once the stream named it. */
  const turnAnswer = useRef<string | null>(null)
  // A mutation: its errors reach the session (Access, key) and the
  // network notice, as every write of the app. It is never kept.
  const turn = useMutation({
    mutationFn: async (text: string) => {
      let id = current
      if (!id)
        id = adopt(
          await client.createAgentConversation({
            credentialId: keyValue,
            model,
          }),
        )
      turnConversation.current = id
      const conversationId = id
      return client.sendAgentMessage(conversationId, text, {
        signal: deadline(streamTimeoutMs, leave.current.signal),
        onEvent: (event) => {
          if (event.type === 'tool') {
            const answer = turnAnswer.current ?? ''
            setLive((known) => ({
              ...known,
              [answer]: withToolEvent(known[answer], event),
            }))
          } else if (event.type === 'start') {
            turnAnswer.current = event.assistantMessage.id
            patch(conversationId, (messages) =>
              upsert(messages, event.userMessage, event.assistantMessage),
            )
            setStreaming({ id: event.assistantMessage.id, text: '' })
            // Accepted: the field is emptied, unless it holds a new text.
            setDraft((value) => (value.trim() === text ? '' : value))
          } else if (event.type === 'delta') {
            pendingText.current += event.text
            if (!pieceQueued.current) {
              pieceQueued.current = true
              pieceTimer.current = setTimeout(showPending, pieceDelayMs)
            }
          } else {
            // The stored answer wins: a fixed answer replaces the text so far.
            clearTimeout(pieceTimer.current)
            pieceQueued.current = false
            pendingText.current = ''
            setStreaming((state) => state && { id: null, text: '' })
            patch(conversationId, (messages) => upsert(messages, event.message))
          }
        },
      })
    },
  })

  async function send(content: string) {
    const text = content.trim()
    if (!text || streaming) return
    setProblem(null)
    setNotice(null)
    setStreaming({ id: null, text: '' })
    turnConversation.current = null
    turnAnswer.current = null
    try {
      const final = await turn.mutateAsync(text)
      // Cut before its end: REST reads what the server stored.
      if (!final) setProblem({ code: 'failure_DISCONNECTED' })
    } catch (error) {
      if (leave.current.signal.aborted) return
      // Only an abort is no error of the API: the stream outlived its
      // deadline, the same as a cut.
      setProblem(
        error instanceof ApiError
          ? problemOf(error)
          : { code: 'failure_DISCONNECTED' },
      )
    } finally {
      if (!leave.current.signal.aborted) {
        showPending()
        setStreaming(null)
        setFocusId(turnAnswer.current)
        const id = turnConversation.current
        if (id) void queryClient.invalidateQueries({ queryKey: detailKey(id) })
        void queryClient.invalidateQueries({
          queryKey: agentConversationsKey(userId),
        })
        void queryClient.invalidateQueries({ queryKey: agentUsageKey(userId) })
      }
    }
  }

  // Both run on a conversation shown: their buttons wait for one.
  const stop = useExclusive(
    useMutation({ mutationFn: () => client.stopAgentTurn(current!) }),
  )
  const remove = useExclusive(
    useMutation({
      mutationFn: async (id: string) => {
        await client.deleteAgentConversation(id)
        return id
      },
    }),
  )
  const clear = () => {
    setClearing(false)
    setProblem(null)
    remove.run(current!, {
      onSuccess: (id) => {
        queryClient.removeQueries({ queryKey: detailKey(id) })
        setChosen(null)
        setNotice(t('cleared'))
        void queryClient.invalidateQueries({
          queryKey: agentConversationsKey(userId),
        })
      },
      onError: (error) => setProblem(problemOf(error)),
    })
  }
  const choose = (id: string | null) => {
    setChosen(id)
    setProblem(null)
    setNotice(null)
    setClearing(false)
  }

  const busy = Boolean(streaming)
  const messages = (conversation?.messages ?? []).map((message) =>
    streaming && message.id === streaming.id
      ? { ...message, content: streaming.text }
      : message,
  )
  const lastId = messages.at(-1)?.id
  const canSend =
    Boolean(draft.trim()) &&
    !busy &&
    (current ? Boolean(conversation?.credentialId) : Boolean(keyValue))
  const keyLabel = (id: string | null) =>
    keys.find((key) => key.id === id)?.label ?? t('keyGone')
  const modelLabel = (id: string) =>
    agentModels.includes(id as AgentModel) ? t(`model_${id}`) : id
  const dateLabel = (iso: string) =>
    t('mobile:assistantConversation', { date: new Date(iso) })

  return (
    <>
      <Panel>
        <ChipGroup label={t('mobile:assistantConversations')}>
          <Chip
            label={t('newConversation')}
            checked={current === null}
            disabled={busy}
            onPress={() => choose(null)}
          />
          {conversations.data?.map((summary) => (
            <Chip
              key={summary.id}
              label={dateLabel(summary.updatedAt)}
              checked={summary.id === current}
              disabled={busy}
              onPress={() => choose(summary.id)}
            />
          ))}
        </ChipGroup>
        <QueryState
          query={conversations}
          loadingText={t('mobile:assistantConversationsLoading')}
        />
        {current === null ? (
          <>
            <ChipGroup label={t('key')}>
              {keys.map((key) => (
                <Chip
                  key={key.id}
                  label={key.label}
                  checked={key.id === keyValue}
                  disabled={busy}
                  onPress={() => setCredentialId(key.id)}
                />
              ))}
            </ChipGroup>
            <ChipGroup label={t('model')}>
              {agentModels.map((id) => (
                <Chip
                  key={id}
                  label={t(`model_${id}`)}
                  checked={id === model}
                  disabled={busy}
                  onPress={() => setModel(id)}
                />
              ))}
            </ChipGroup>
          </>
        ) : (
          conversation && (
            <>
              <Text style={{ ...labelText, color: palette.muted }}>
                {t('mobile:assistantKeyModel', {
                  key: keyLabel(conversation.credentialId),
                  model: modelLabel(conversation.model),
                })}
              </Text>
              {clearing ? (
                <View style={{ gap: space(2) }}>
                  <Message tone="warning">
                    {`${t('clearTitle')} ${t('clearHelp')}`}
                  </Message>
                  <Button
                    label={t('clear')}
                    accessibilityLabel={t('mobile:assistantClearConfirm')}
                    disabled={remove.busy}
                    onPress={clear}
                  />
                  <Button
                    variant="outlined"
                    label={t('common:cancel')}
                    onPress={() => setClearing(false)}
                  />
                </View>
              ) : (
                <Button
                  variant="outlined"
                  label={t('clear')}
                  disabled={busy || remove.busy}
                  onPress={() => setClearing(true)}
                />
              )}
            </>
          )
        )}
      </Panel>
      <Panel>
        {current && <QueryState query={detail} loadingText={t('loading')} />}
        {notice && <Message tone="success">{notice}</Message>}
        {!messages.length && !loading && <Body muted>{t('empty')}</Body>}
        <View accessibilityLabel={t('conversation')} style={{ gap: space(4) }}>
          {messages.map((message) => (
            <MessageBubble
              key={message.id}
              ref={message.id === focusId ? answerRef : undefined}
              message={message}
              live={live[message.id]}
              resumable={
                message.id === lastId &&
                message.role === 'ASSISTANT' &&
                (message.status === 'STOPPED' || message.status === 'FAILED') &&
                !busy &&
                Boolean(conversation?.credentialId)
              }
              onResume={() => void send(t('resumePrompt'))}
              server={server}
            />
          ))}
        </View>
        {streaming && <Message busy>{t('writing')}</Message>}
      </Panel>
      <Panel>
        {problem && (
          <>
            <Message tone="error">
              {t(problem.code, { ...problem.params })}
            </Message>
            {keyProblems.has(problem.code) && (
              <SiteKeysButton server={server} />
            )}
          </>
        )}
        {conversation && !conversation.credentialId && (
          <>
            <Message tone="warning" live={false}>
              {t('errors:CREDENTIAL_MISSING')}
            </Message>
            <SiteKeysButton server={server} />
          </>
        )}
        {stop.isError && (
          <Message tone="error">
            {t(problemOf(stop.error).code, { ...problemOf(stop.error).params })}
          </Message>
        )}
        <Field
          label={t('input')}
          help={t('privacy')}
          placeholder={t('placeholder')}
          value={draft}
          onChangeText={setDraft}
          multiline
          maxLength={maxAgentMessageLength}
          textAlignVertical="top"
        />
        <Button
          label={t('send')}
          disabled={!canSend}
          onPress={() => void send(draft)}
        />
        <Button
          variant="outlined"
          label={t('stop')}
          disabled={!streaming?.id || stop.busy}
          onPress={() => stop.run(undefined)}
        />
        {usage.data && (
          <Text style={{ ...labelText, color: palette.muted }}>
            {t('usage', usage.data)}
          </Text>
        )}
      </Panel>
    </>
  )
}
