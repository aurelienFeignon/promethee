import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { ReactNode, Ref } from 'react'
import { View } from 'react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ApiError,
  agentConversationKey,
  agentConversationsKey,
  agentModels,
  agentUsageKey,
  assistantNoticeVersion,
  childGate,
  childProblemOf,
  childReachable,
  childTurnOutcome,
  defaultAgentModel,
  errorCode,
  isEnded,
  maxAgentMessageLength,
  maxChildMessageLength,
  problemOf,
  upsertMessages,
  withToolEvent,
} from '@promethee/api-client'
import type {
  AgentConversation,
  AgentConversationDetail,
  AgentMessage,
  AgentModel,
  LiveTools,
  OwnAssistant,
  Problem,
  ProviderCredential,
} from '@promethee/api-client'
import { useLaterFocus } from '../a11y'
import { deadline, streamTimeoutMs } from '../api'
import {
  AssentCard,
  ChildHelpLinks,
  LockedCard,
  ParentCodeGate,
  SessionEndedCard,
} from '../assistant/ChildGate'
import { SiteKeysButton } from '../assistant/KeysPanel'
import { Markdown, MessageLinks } from '../assistant/Markdown'
import {
  useAiAvailable,
  useConversation,
  useConversations,
  useCredentials,
  useOwnAssistant,
  useUsage,
} from '../assistant/queries'
import { ToolCalls, ToolNotices } from '../assistant/ToolActivity'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  Field,
  Message,
  Panel,
  QueryState,
  RequestError,
  Text,
} from '../components/ui'
import type { ViewRef } from '../components/ui'
import { useExclusive } from '../exclusive'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { useOffline } from '../network'
import { planProposalsPrefix } from '../projects/queries'
import { profileKey } from '../session/useSession'
import { labelText, radius, space, usePalette } from '../theme'

/** The error whose cure is a key, typed on the site. */
const keyMissing = 'errors:CREDENTIAL_MISSING'

/**
 * Longest wait before the pieces of text reach the screen: a render per
 * piece would slow a phone, a render every 100 ms still reads as a flow.
 */
export const pieceDelayMs = 100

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
  navigate,
  keysOnSite,
  ref,
}: {
  message: AgentMessage
  /** The tools of the answer, as its stream told them. */
  live?: LiveTools
  resumable: boolean
  onResume: () => void
  server: string
  /** Opens in the app a lesson, and for a child the help pages. */
  navigate: Navigate
  /** A refused key leads to the keys of the site; a child's is its adult's. */
  keysOnSite: boolean
  ref?: Ref<ViewRef>
}) {
  const { t } = useTranslation(['assistant', 'mobile'])
  const palette = usePalette()
  const mine = message.role === 'USER'
  const ended = isEnded(message)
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
      {!mine && (
        <MessageLinks
          source={message.content}
          server={server}
          navigate={navigate}
        />
      )}
      {live && <ToolNotices live={live} server={server} navigate={navigate} />}
      {!mine && keysOnSite && message.failure === 'KEY_REFUSED' && (
        <SiteKeysButton server={server} />
      )}
      {resumable && (
        <Button variant="outlined" label={t('resume')} onPress={onResume} />
      )}
    </View>
  )
})

/**
 * The head of both assistant screens: the banner, the network, and whether
 * the server has an assistant at all. The screen itself follows once it
 * has one.
 */
function AssistantFrame({
  learner,
  banner,
  unavailable,
  children,
}: {
  learner: Learner
  banner: ReactNode
  /** Said when the server has no assistant. */
  unavailable: string
  children: ReactNode
}) {
  const { t } = useTranslation('mobile')
  const available = useAiAvailable(learner)
  const offline = useOffline()
  return (
    <>
      <Panel>
        {banner}
        {offline ? (
          <Message tone="warning">{t('assistantOffline')}</Message>
        ) : (
          <Body muted>{t('assistantNetwork')}</Body>
        )}
      </Panel>
      <QueryState query={available} loadingText={t('loading')} />
      {available.data === false && (
        <Panel>
          <Message tone="warning" live={false}>
            {unavailable}
          </Message>
        </Panel>
      )}
      {available.data && children}
    </>
  )
}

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
  navigate,
}: {
  learner: Learner
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation(['assistant', 'accounts'])
  return (
    <AssistantFrame
      learner={learner}
      banner={<Body muted>{t('transparency')}</Body>}
      unavailable={t('accounts:grantUnavailable')}
    >
      <AdultKeys learner={learner} server={server} navigate={navigate} />
    </AssistantFrame>
  )
}

/** The keys of the adult, read from the site: a conversation needs one. */
function AdultKeys({
  learner,
  server,
  navigate,
}: {
  learner: Learner
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation(['accounts', 'mobile'])
  const keys = useCredentials(learner, true)
  return (
    <>
      <QueryState query={keys} loadingText={t('keysLoading')} />
      {keys.data?.length === 0 && (
        <Panel>
          <Body>{t('mobile:assistantNoKey')}</Body>
          <SiteKeysButton server={server} />
        </Panel>
      )}
      {Boolean(keys.data?.length) && (
        <Conversation
          learner={learner}
          who={{ kind: 'adult', keys: keys.data! }}
          server={server}
          navigate={navigate}
        />
      )}
    </>
  )
}

/**
 * The child's assistant (ADR 0006, T5), with the guards of the site's
 * panel: the API decides, the screen shows. The profile, read again as the
 * screen opens, back in the foreground and when the page is pulled down,
 * tells whether a parent opened it; then come the notice to agree to, the
 * parent code of each session in WITH_ADULT mode, and the conversation,
 * key and model coming from the grant. The banner and the help pages stay
 * in sight whatever the state. Nothing of it is kept on the phone, the
 * code least of all.
 */
export function ChildAssistantScreen({
  learner,
  server,
  navigate,
}: {
  learner: Learner
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation(['assistant', 'mobile'])
  return (
    <AssistantFrame
      learner={learner}
      banner={
        <>
          <Body>{t('childTransparency')}</Body>
          <ChildHelpLinks navigate={navigate} />
        </>
      }
      unavailable={t('mobile:childAssistantUnavailable')}
    >
      <ChildState learner={learner} server={server} navigate={navigate} />
    </AssistantFrame>
  )
}

/** The child's assistant once its profile is read again: nothing before. */
function ChildState({
  learner,
  server,
  navigate,
}: {
  learner: Learner
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation(['mobile', 'common'])
  const own = useOwnAssistant(learner)
  if (own.assistant !== undefined)
    return (
      <Conversation
        learner={learner}
        who={{ kind: 'child', assistant: own.assistant }}
        server={server}
        navigate={navigate}
      />
    )
  return (
    <Panel>
      {own.failed ? (
        <>
          <RequestError error={own.profile.error} />
          <Button
            variant="outlined"
            label={t('common:retry')}
            onPress={() => void own.profile.refetch()}
          />
        </>
      ) : (
        <Message busy>{t('loading')}</Message>
      )}
    </Panel>
  )
}

/**
 * Whose conversation it is: an adult with its keys, or a child with its
 * assistant, null when closed.
 */
type Who =
  | { kind: 'adult'; keys: readonly ProviderCredential[] }
  | { kind: 'child'; assistant: OwnAssistant | null }

function Conversation({
  learner,
  who,
  server,
  navigate,
}: {
  learner: Learner
  who: Who
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation(['assistant', 'mobile', 'common', 'errors'])
  const { client, userId } = learner
  const queryClient = useQueryClient()
  const palette = usePalette()
  /**
   * The conversation shown, null for a new one. Undefined until the list
   * is read: the latest is then chosen once, and stays, even when another
   * device puts one on top of the list.
   */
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
  const focusLater = useLaterFocus()
  /** Leaving the screen cuts the stream: the server stops the turn. */
  const leave = useRef(new AbortController())
  useEffect(() => {
    const controller = leave.current
    return () => {
      controller.abort()
      clearTimeout(pieceTimer.current)
    }
  }, [])

  const isChild = who.kind === 'child'
  /** The child's assistant, null when closed; undefined for an adult. */
  const child = isChild ? who.assistant : undefined
  /** The adult's provider keys, one at least; none for a child. */
  const keys = isChild ? [] : who.keys
  // Before the child's agreement, no request reaches the assistant.
  const reachable = childReachable(child)
  const conversations = useConversations(learner, reachable)
  if (chosen === undefined && conversations.data)
    setChosen(conversations.data[0]?.id ?? null)
  const current = chosen ?? null
  const detail = useConversation(
    learner,
    current,
    Boolean(streaming),
    reachable,
  )
  const usage = useUsage(learner, reachable)
  const conversation = current ? detail.data : undefined
  const loading = Boolean(current) && detail.isPending
  const keyValue = conversation
    ? (conversation.credentialId ?? '')
    : ((credentialId || keys[0]?.id) ?? '')
  // A child's conversation takes messages in the session that opened it.
  const sessionOpen = conversation?.current !== false
  const listed = chosen !== undefined
  const { ended, card } = childGate({
    learner: child,
    problem: problem?.code,
    current,
    loading,
    sessionOpen,
    listed,
  })

  // The answer is read once, whole, when its turn ends: TalkBack takes it
  // with the focus. The pieces are never announced one by one.
  useEffect(() => {
    if (!focusId || !answerRef.current) return
    focusLater(answerRef.current)
    setFocusId(null)
  })

  // The pieces of text go to the screen together, every 100 ms at most.
  const pendingText = useRef('')
  const pieceTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** The pieces waiting are dropped, with their timer. */
  const dropPending = () => {
    clearTimeout(pieceTimer.current)
    pieceTimer.current = undefined
    pendingText.current = ''
  }
  const showPending = () => {
    const piece = pendingText.current
    dropPending()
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
      // A closed session of a child is not written to: a new one opens.
      let id = isChild && !sessionOpen ? null : current
      if (!id)
        id = adopt(
          await client.createAgentConversation(
            isChild ? {} : { credentialId: keyValue, model },
          ),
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
            // The card « À valider » of the project shows the new draft.
            if (event.proposal)
              void queryClient.invalidateQueries({
                queryKey: planProposalsPrefix,
              })
          } else if (event.type === 'start') {
            turnAnswer.current = event.assistantMessage.id
            patch(conversationId, (messages) =>
              upsertMessages(
                messages,
                event.userMessage,
                event.assistantMessage,
              ),
            )
            setStreaming({ id: event.assistantMessage.id, text: '' })
            // Accepted: the field is emptied, unless it holds a new text.
            setDraft((value) => (value.trim() === text ? '' : value))
          } else if (event.type === 'delta') {
            pendingText.current += event.text
            pieceTimer.current ??= setTimeout(showPending, pieceDelayMs)
          } else {
            // The stored answer wins: a fixed answer replaces the text so far.
            dropPending()
            setStreaming((state) => state && { id: null, text: '' })
            patch(conversationId, (messages) =>
              upsertMessages(messages, event.message),
            )
          }
        },
      })
    },
  })

  async function send(content: string) {
    const text = content.trim()
    if (!text || streaming) return
    // The conversation shown is chosen for good, the list being read or not.
    setChosen(current)
    setProblem(null)
    setNotice(null)
    setStreaming({ id: null, text: '' })
    turnConversation.current = null
    turnAnswer.current = null
    /** The parent closed the child's assistant during the turn. */
    let closed = false
    try {
      const final = await turn.mutateAsync(text)
      // Cut before its end: REST reads what the server stored.
      if (!final) setProblem({ code: 'failure_DISCONNECTED' })
      else ({ closed } = childTurnOutcome(isChild, final))
    } catch (error) {
      if (leave.current.signal.aborted) return
      const outcome = childTurnOutcome(isChild, { code: errorCode(error) })
      closed = outcome.closed
      // The session ended: WITH_ADULT asks the parent code again.
      if (outcome.sessionClosed) setChosen(null)
      // Only an abort is no error of the API: the stream outlived its
      // deadline, the same as a cut.
      setProblem(
        !(error instanceof ApiError)
          ? { code: 'failure_DISCONNECTED' }
          : isChild
            ? childProblemOf(error)
            : problemOf(error),
      )
    } finally {
      if (!leave.current.signal.aborted) {
        if (closed) {
          // The flow stopped: the profile tells the card of the site.
          setProblem({ code: 'childClosed' })
          void queryClient.invalidateQueries({ queryKey: profileKey })
        }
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

  // « Reprendre » keeps one identity: the bubbles do not render again.
  const sendLatest = useRef(send)
  useLayoutEffect(() => {
    sendLatest.current = send
  })
  const resume = useCallback(
    () => void sendLatest.current(t('resumePrompt')),
    [t],
  )

  // « Arrêter » stops the turn under way, whose stream named its answer;
  // « Effacer » waits for a conversation shown.
  const stop = useExclusive(
    useMutation({
      mutationFn: () => client.stopAgentTurn(turnConversation.current!),
    }),
  )
  const remove = useExclusive(
    useMutation({
      mutationFn: (id: string) => client.deleteAgentConversation(id),
    }),
  )
  const clear = () => {
    setClearing(false)
    setProblem(null)
    remove.run(current!, {
      onSuccess: (_, id) => {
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

  // The child's agreement and the opening of a session are writes of the
  // app, one at a time: their errors reach the session (Access, key) and
  // the network notice. The agreement waits for the profile read again,
  // which then shows the next card.
  const agree = useExclusive(
    useMutation({
      mutationFn: async () => {
        await client.assentAssistant(assistantNoticeVersion)
        await queryClient.invalidateQueries({ queryKey: profileKey })
      },
    }),
  )
  // The parent code is no variable of the mutation, so that it never
  // enters the cache of the queries: it waits in a ref for the one request
  // that sends it.
  const parentCode = useRef<string | undefined>(undefined)
  const opening = useExclusive(
    useMutation({
      mutationFn: () => {
        const code = parentCode.current
        parentCode.current = undefined
        return client.createAgentConversation(
          code === undefined ? {} : { parentCode: code },
        )
      },
    }),
  )
  const gateBusy = agree.busy || opening.busy

  const assent = () => {
    setProblem(null)
    agree.run(undefined, {
      onError: (error) => setProblem(problemOf(error)),
    })
  }

  const startSession = (code: string) => {
    setProblem(null)
    parentCode.current = code
    opening.run(undefined, {
      onSuccess: (created) => {
        adopt(created)
        void queryClient.invalidateQueries({
          queryKey: agentConversationsKey(userId),
        })
      },
      onError: (error) => setProblem(childProblemOf(error)),
      // Cleared again once settled: the request read and cleared it, but a
      // tap that `run` ignored, a session opening, set it once more, and it
      // must not wait for a later request.
      onSettled: () => {
        parentCode.current = undefined
      },
    })
  }

  const busy = Boolean(streaming)
  const messages = (conversation?.messages ?? []).map((message) =>
    streaming && message.id === streaming.id
      ? { ...message, content: streaming.text }
      : message,
  )
  const lastId = messages.at(-1)?.id
  // A conversation whose key is gone tells it once, the error of a turn
  // included. A child's key is its adult's: the API tells it in its words.
  const keyGone =
    !isChild && Boolean(conversation && !conversation.credentialId)
  const shownProblem = keyGone && problem?.code === keyMissing ? null : problem
  const canSend =
    Boolean(draft.trim()) &&
    !busy &&
    (isChild ||
      (current ? Boolean(conversation?.credentialId) : Boolean(keyValue)))
  const problemText = ({ code, params }: Problem) => t(code, { ...params })
  const problemMessage = problem && (
    <Message tone="error">{problemText(problem)}</Message>
  )
  /** The card that stands in for the conversation, for a child. */
  const gate =
    card === 'locked' ? (
      <LockedCard closed={problem?.code === 'childClosed'} />
    ) : card === 'assent' ? (
      <AssentCard busy={gateBusy} problem={problemMessage} onAssent={assent} />
    ) : card === 'code' ? (
      <ParentCodeGate
        busy={gateBusy}
        problem={
          problemMessage ??
          (ended && <Message>{t('childSessionEnded')}</Message>)
        }
        onStart={startSession}
      />
    ) : null

  if (gate) return <Panel>{gate}</Panel>
  // A child writes once its sessions are read: the API then tells whether
  // the latest one still takes messages.
  if (isChild && !listed)
    return (
      <Panel>
        <QueryState
          query={conversations}
          loadingText={t('mobile:assistantConversationsLoading')}
        />
      </Panel>
    )
  return (
    <>
      {isChild ? (
        !ended && (
          <Panel>
            <Button
              variant="outlined"
              label={t('newSession')}
              disabled={!current || busy}
              onPress={() => choose(null)}
            />
          </Panel>
        )
      ) : (
        <AdultConversationBar
          conversations={conversations}
          current={current}
          conversation={conversation}
          keys={keys}
          keyValue={keyValue}
          model={model}
          busy={busy}
          clearing={clearing}
          removing={remove.busy}
          onChoose={choose}
          onKey={setCredentialId}
          onModel={setModel}
          onClearing={setClearing}
          onClear={clear}
        />
      )}
      <Panel>
        {current && <QueryState query={detail} loadingText={t('loading')} />}
        {notice && <Message tone="success">{notice}</Message>}
        {!messages.length && !loading && (
          <Body muted>{t(isChild ? 'childEmpty' : 'empty')}</Body>
        )}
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
                isEnded(message) &&
                !busy &&
                sessionOpen &&
                Boolean(conversation?.credentialId)
              }
              onResume={resume}
              server={server}
              navigate={navigate}
              keysOnSite={!isChild}
            />
          ))}
        </View>
        {streaming && <Message busy>{t('writing')}</Message>}
      </Panel>
      {/* A closed session stays readable, with no field to write in. */}
      {ended ? (
        <Panel>
          <SessionEndedCard onRestart={() => choose(null)} />
        </Panel>
      ) : (
        <Panel>
          {shownProblem && (
            <>
              <Message tone="error">{problemText(shownProblem)}</Message>
              {shownProblem.code === keyMissing && (
                <SiteKeysButton server={server} />
              )}
            </>
          )}
          {keyGone && (
            <>
              <Message tone="warning" live={false}>
                {t('errors:CREDENTIAL_MISSING')}
              </Message>
              <SiteKeysButton server={server} />
            </>
          )}
          {stop.isError && <RequestError error={stop.error} />}
          <Field
            label={t('input')}
            help={t('privacy')}
            placeholder={t('placeholder')}
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={isChild ? maxChildMessageLength : maxAgentMessageLength}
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
      )}
    </>
  )
}

/**
 * The adult's conversations, the key and the model of a new one, or the
 * key and the model of the one shown, which « Effacer » deletes after a
 * confirmation.
 */
function AdultConversationBar({
  conversations,
  current,
  conversation,
  keys,
  keyValue,
  model,
  busy,
  clearing,
  removing,
  onChoose,
  onKey,
  onModel,
  onClearing,
  onClear,
}: {
  conversations: ReturnType<typeof useConversations>
  current: string | null
  conversation: AgentConversationDetail | undefined
  keys: readonly ProviderCredential[]
  keyValue: string
  model: AgentModel
  /** A turn is under way. */
  busy: boolean
  clearing: boolean
  removing: boolean
  onChoose: (id: string | null) => void
  onKey: (id: string) => void
  onModel: (model: AgentModel) => void
  onClearing: (clearing: boolean) => void
  onClear: () => void
}) {
  const { t } = useTranslation(['assistant', 'mobile', 'common'])
  const palette = usePalette()
  const keyLabel = (id: string | null) =>
    keys.find((key) => key.id === id)?.label ?? t('keyGone')
  const modelLabel = (id: string) =>
    agentModels.includes(id as AgentModel) ? t(`model_${id}`) : id
  const dateLabel = (iso: string) =>
    t('mobile:assistantConversation', { date: new Date(iso) })
  return (
    <Panel>
      <ChipGroup label={t('mobile:assistantConversations')}>
        <Chip
          label={t('newConversation')}
          checked={current === null}
          disabled={busy}
          onPress={() => onChoose(null)}
        />
        {conversations.data?.map((summary) => (
          <Chip
            key={summary.id}
            label={dateLabel(summary.updatedAt)}
            checked={summary.id === current}
            disabled={busy}
            onPress={() => onChoose(summary.id)}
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
                onPress={() => onKey(key.id)}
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
                onPress={() => onModel(id)}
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
                  disabled={removing}
                  onPress={onClear}
                />
                <Button
                  variant="outlined"
                  label={t('common:cancel')}
                  onPress={() => onClearing(false)}
                />
              </View>
            ) : (
              <Button
                variant="outlined"
                label={t('clear')}
                disabled={busy || removing}
                onPress={() => onClearing(true)}
              />
            )}
          </>
        )
      )}
    </Panel>
  )
}
