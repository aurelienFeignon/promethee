import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Drawer,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import ArrowBack from '@mui/icons-material/ArrowBack'
import Close from '@mui/icons-material/Close'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined'
import StopOutlined from '@mui/icons-material/StopOutlined'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  agentConversationKey,
  agentConversationsKey,
  agentModels,
  agentUsageKey,
  assistantNoticeVersion,
  defaultAgentModel,
  errorCode,
  maxAgentMessageLength,
  maxChildMessageLength,
} from '@promethee/api-client'
import type {
  AgentContext,
  AgentConversation,
  AgentConversationDetail,
  AgentMissing,
  AgentProposalNotice,
  AgentPrintNotice,
  AgentCircuitNotice,
  AgentTemplateNotice,
  ApiError,
  ProviderCredential,
  AgentMessage,
  AgentModel,
  AgentStreamEvent,
  OwnAssistant,
} from '@promethee/api-client'
import { useApiClient } from '../../api'
import { NativeSelectField } from '../../components/NativeSelectField'
import { QueryState } from '../../components/QueryState'
import { monoFontFamily, raisedSx } from '../../theme'
import { Markdown } from './Markdown'
import {
  CircuitNotice,
  MissingList,
  ProposalNotice,
  PrintNotice,
  TemplateNotice,
  ToolCalls,
} from './ToolActivity'
import { planProposalsPrefix } from '../projects/PlanProposals'
import { sessionKey } from '../auth/sessionKey'
import {
  AssentCard,
  ChildHelpLinks,
  LockedCard,
  ParentCodeGate,
  SessionEndedCard,
} from './ChildGate'
import type { ShownCall } from './ToolActivity'

/** Width of the drawer on large screens. */
const drawerWidth = 480

const monoNoteSx = {
  fontFamily: monoFontFamily,
  fontSize: '0.75rem',
  letterSpacing: '0.02em',
} as const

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

/** A refusal or a failure of the panel, told by its code. */
type Problem = { code: string; params?: Record<string, unknown> }

/** The problem told by an error of the API client. */
const problemOf = (error: unknown): Problem => ({
  code: `errors:${errorCode(error)}`,
  params: (error as Partial<ApiError>).params,
})

/**
 * The problem told to a child: a missing key is its adult's to fix, said
 * in its own words.
 */
const childProblemOf = (error: unknown): Problem => {
  const code = errorCode(error)
  if (code === 'CREDENTIAL_MISSING') return { code: 'childCredentialMissing' }
  // The API ended the session, after an escalation for one.
  if (code === 'SESSION_CLOSED') return { code: 'childSessionEnded' }
  return problemOf(error)
}

/** Longest wait for a turn of another tab: past it, the reads stop. */
export const streamingPollMs = 90_000

/**
 * Delay of the next read of a conversation whose turn streams in another
 * tab, or false: none streams, or it began too long ago to still run.
 */
export function streamingPoll(messages: AgentMessage[], now: number) {
  const streaming = messages.find(({ status }) => status === 'STREAMING')
  return streaming && now - Date.parse(streaming.createdAt) < streamingPollMs
    ? 2000
    : false
}

/**
 * What the stream told of the tools of an answer: its calls as they go,
 * by identifier, and the results of `project_missing`, `plan_propose`,
 * `stl_template_suggest`, `slip_prepare` and `circuit_check`, which REST
 * never gives back.
 */
export interface LiveTools {
  calls: (ShownCall & { id: string })[]
  missing: AgentMissing[]
  proposals?: AgentProposalNotice[]
  templates?: AgentTemplateNotice[]
  prints?: AgentPrintNotice[]
  circuits?: AgentCircuitNotice[]
}

/** The tools of a turn after one more event of its stream. */
function withToolEvent(
  live: LiveTools | undefined,
  event: Extract<AgentStreamEvent, { type: 'tool' }>,
): LiveTools {
  const {
    calls = [],
    missing = [],
    proposals = [],
    templates = [],
    prints = [],
    circuits = [],
  } = live ?? {}
  const call = { id: event.id, name: event.name, status: event.status }
  return {
    calls: calls.some(({ id }) => id === event.id)
      ? calls.map((known) => (known.id === event.id ? call : known))
      : [...calls, call],
    missing: event.missing ? [...missing, event.missing] : missing,
    proposals: event.proposal ? [...proposals, event.proposal] : proposals,
    templates: event.template ? [...templates, event.template] : templates,
    prints: event.print ? [...prints, event.print] : prints,
    circuits: event.circuit ? [...circuits, event.circuit] : circuits,
  }
}

/** A message; only the one that streams renders again at each piece. */
const MessageBubble = memo(function MessageBubble({
  message,
  onResume,
  resumable,
  live,
}: {
  message: AgentMessage
  onResume: () => void
  resumable: boolean
  /** The tools of the answer, as its stream told them. */
  live?: LiveTools
}) {
  const { t } = useTranslation('assistant')
  const mine = message.role === 'USER'
  const ended = message.status === 'STOPPED' || message.status === 'FAILED'
  // Once stored, the message tells its calls; while it streams, the stream.
  const calls: readonly ShownCall[] = message.toolCalls.length
    ? message.toolCalls
    : (live?.calls ?? [])
  return (
    <Box
      component="li"
      sx={{
        listStyle: 'none',
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: mine ? '85%' : '92%',
        display: 'grid',
        gap: 1,
      }}
    >
      <Typography component="span" sx={visuallyHidden}>
        {t(mine ? 'you' : 'assistant')}
      </Typography>
      {!mine && (
        <Box sx={{ px: 1 }}>
          <ToolCalls calls={calls} />
        </Box>
      )}
      <Box
        sx={{
          ...raisedSx,
          px: 4,
          py: 3,
          borderRadius: 4,
          ...(mine
            ? { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }
            : { bgcolor: 'background.paper' }),
        }}
      >
        {mine ? message.content : <Markdown source={message.content} />}
        {!mine && message.status === 'STREAMING' && !message.content && '…'}
        {live?.missing.map((missing, index) => (
          <Box key={index} sx={{ mt: 3 }}>
            <MissingList missing={missing} />
          </Box>
        ))}
        {live?.proposals?.map((notice, index) => (
          <Box key={index} sx={{ mt: 3 }}>
            <ProposalNotice notice={notice} />
          </Box>
        ))}
        {live?.templates?.map((notice, index) => (
          <Box key={index} sx={{ mt: 3 }}>
            <TemplateNotice notice={notice} />
          </Box>
        ))}
        {live?.prints?.map((notice, index) => (
          <Box key={index} sx={{ mt: 3 }}>
            <PrintNotice notice={notice} />
          </Box>
        ))}
        {live?.circuits?.map((notice, index) => (
          <Box key={index} sx={{ mt: 3 }}>
            <CircuitNotice notice={notice} />
          </Box>
        ))}
      </Box>
      {!mine && ended && (
        <Stack spacing={1} sx={{ px: 1 }}>
          {message.failure && (
            <Typography variant="body2" color="warning.main">
              {t(`failure_${message.failure}`)}
            </Typography>
          )}
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <PauseCircleOutlined fontSize="small" color="disabled" />
            <Typography sx={monoNoteSx} color="text.secondary">
              {t('interrupted')}
            </Typography>
            {resumable && (
              <Button size="small" onClick={onResume}>
                {t('resume')}
              </Button>
            )}
          </Stack>
        </Stack>
      )}
    </Box>
  )
})

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const

/**
 * The assistant's panel (ADR 0006, T3), aligned on the Stitch screens
 * « Assistant (tiroir) » and « Assistant plein écran »: a drawer on the
 * right of large screens, the whole screen under 1024 px. It holds one
 * conversation at a time, the latest one when it opens, so that a reload
 * finds it again; the text of a turn comes as a stream and REST reads the
 * conversation again after a cut.
 *
 * For a child (T5), the panel follows its grant: a card while no parent
 * opened it, the notice to agree to, then, in WITH_ADULT mode, the parent
 * code that opens each session. Key and model come from the grant.
 */
export function AssistantPanel({
  userId,
  keys,
  open,
  onClose,
  context,
  subject,
  learner,
}: {
  userId: string
  /** The adult's provider keys, one at least. */
  keys: readonly ProviderCredential[]
  open: boolean
  onClose: () => void
  /** What the panel is about: the element or the destination shown. */
  context: string
  /** The lesson or the project shown, sent with each message. */
  subject?: AgentContext
  /** A child's assistant, null when closed; undefined for an adult. */
  learner?: OwnAssistant | null
}) {
  const { t } = useTranslation(['assistant', 'errors', 'common'])
  const client = useApiClient()
  const queryClient = useQueryClient()
  const fullScreen = useMediaQuery((theme: Theme) =>
    theme.breakpoints.down('lg'),
  )
  const input = useRef<HTMLTextAreaElement>(null)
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
  /** The tools of the answers of this session, by message. */
  const [live, setLive] = useState<Record<string, LiveTools>>({})
  const [problem, setProblem] = useState<Problem | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [clearing, setClearing] = useState(false)
  /** A request of the child's gate: its agreement or a session. */
  const [gateBusy, setGateBusy] = useState(false)
  const child = learner !== undefined
  // A child reads its conversations once its assistant is open and agreed.
  const reachable = !child || Boolean(learner?.assented)

  const conversations = useQuery({
    queryKey: agentConversationsKey(userId),
    queryFn: ({ signal }) => client.listAgentConversations(signal),
    enabled: open && reachable,
  })
  const usage = useQuery({
    queryKey: agentUsageKey(userId),
    queryFn: ({ signal }) => client.getAgentUsage(signal),
    enabled: open && reachable,
  })
  const current =
    chosen === undefined ? (conversations.data?.[0]?.id ?? null) : chosen
  const detail = useQuery({
    queryKey: agentConversationKey(userId, current ?? ''),
    queryFn: ({ signal }) => client.getAgentConversation(current!, signal),
    enabled: open && reachable && Boolean(current),
    // A turn of another tab streams: its text is read again until it ends.
    refetchInterval: (query) =>
      !streaming && streamingPoll(query.state.data?.messages ?? [], Date.now()),
  })
  const conversation = current ? detail.data : undefined
  const loading = Boolean(current) && detail.isPending
  const keyValue = conversation
    ? (conversation.credentialId ?? '')
    : ((credentialId || keys[0]?.id) ?? '')
  // A child's conversation takes messages in the session that opened it.
  const sessionOpen = conversation?.current !== false
  const listed = chosen !== undefined || conversations.isSuccess
  // A session the API closed, after an escalation or in another sign-in.
  const ended =
    child &&
    (problem?.code === 'childSessionEnded' ||
      (Boolean(current) && !loading && !sessionOpen))
  const needsCode =
    learner?.mode === 'WITH_ADULT' &&
    learner.assented &&
    listed &&
    !loading &&
    (!current || !sessionOpen)

  // The question field takes the focus once the panel opens; MUI gives it
  // back to the button that opened it on close.
  useEffect(() => {
    if (!open) return
    setNotice(null)
    const timer = setTimeout(() => input.current?.focus())
    return () => clearTimeout(timer)
  }, [open])

  // The pieces of text go to the screen once per frame, not one by one.
  const pendingText = useRef('')
  const frame = useRef<number | null>(null)
  const showPending = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    const piece = pendingText.current
    pendingText.current = ''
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

  async function send(content: string) {
    const text = content.trim()
    if (!text || streaming) return
    setProblem(null)
    setNotice(null)
    setStreaming({ id: null, text: '' })
    // A closed session of a child is not written to: a new one opens.
    let id = sessionOpen ? current : null
    let closed = false
    try {
      if (!id) {
        id = adopt(
          await client.createAgentConversation(
            child ? {} : { credentialId: keyValue, model },
          ),
        )
      }
      const conversationId = id
      let answer = ''
      const final = await client.sendAgentMessage(conversationId, text, {
        context: subject,
        onEvent: (event) => {
          if (event.type === 'tool') {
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
            answer = event.assistantMessage.id
            patch(conversationId, (messages) =>
              upsert(messages, event.userMessage, event.assistantMessage),
            )
            setStreaming({ id: event.assistantMessage.id, text: '' })
            // Accepted: the field is emptied, unless it holds a new text.
            setDraft((value) => (value.trim() === text ? '' : value))
          } else if (event.type === 'delta') {
            pendingText.current += event.text
            frame.current ??= requestAnimationFrame(showPending)
          } else {
            // The stored answer wins: a fixed answer replaces the text so far.
            if (frame.current !== null) cancelAnimationFrame(frame.current)
            frame.current = null
            pendingText.current = ''
            setStreaming((state) => state && { id: null, text: '' })
            patch(conversationId, (messages) => upsert(messages, event.message))
          }
        },
      })
      // Cut before its end: the text received so far is stored.
      if (!final) setProblem({ code: 'failure_DISCONNECTED' })
      else closed = child && final.failure === 'ACCESS_LOST'
    } catch (error) {
      const code = errorCode(error)
      closed = child && code === 'PRIVILEGE_REQUIRED'
      // The session ended: WITH_ADULT asks the parent code again.
      if (child && code === 'SESSION_CLOSED') setChosen(null)
      setProblem(child ? childProblemOf(error) : problemOf(error))
    } finally {
      if (closed) {
        // The parent closed the assistant: the profile tells it again.
        setProblem({ code: 'childClosed' })
        void queryClient.invalidateQueries({ queryKey: sessionKey })
      }
      showPending()
      setStreaming(null)
      if (id) void queryClient.invalidateQueries({ queryKey: detailKey(id) })
      void queryClient.invalidateQueries({
        queryKey: agentConversationsKey(userId),
      })
      void queryClient.invalidateQueries({ queryKey: agentUsageKey(userId) })
      input.current?.focus()
    }
  }

  async function assent() {
    setGateBusy(true)
    setProblem(null)
    try {
      await client.assentAssistant(assistantNoticeVersion)
      await queryClient.invalidateQueries({ queryKey: sessionKey })
    } catch (error) {
      setProblem(problemOf(error))
    } finally {
      setGateBusy(false)
    }
  }

  async function startSession(parentCode: string) {
    setGateBusy(true)
    setProblem(null)
    try {
      adopt(await client.createAgentConversation({ parentCode }))
      void queryClient.invalidateQueries({
        queryKey: agentConversationsKey(userId),
      })
      setTimeout(() => input.current?.focus())
    } catch (error) {
      setProblem(childProblemOf(error))
    } finally {
      setGateBusy(false)
    }
  }

  // Both run on a conversation shown: their buttons wait for one.
  async function stop() {
    try {
      await client.stopAgentTurn(current!)
    } catch (error) {
      setProblem(problemOf(error))
    }
  }

  async function clear() {
    setClearing(false)
    try {
      await client.deleteAgentConversation(current!)
      queryClient.removeQueries({ queryKey: detailKey(current!) })
      setChosen(null)
      setNotice(t('cleared'))
      await queryClient.invalidateQueries({
        queryKey: agentConversationsKey(userId),
      })
    } catch (error) {
      setProblem(problemOf(error))
    }
    input.current?.focus()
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

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void send(draft)
  }
  // Enter sends; Shift + Enter goes to the next line.
  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      void send(draft)
    }
  }

  const messages = (conversation?.messages ?? []).map((message) =>
    streaming && message.id === streaming.id
      ? { ...message, content: streaming.text }
      : message,
  )
  const lastId = messages.at(-1)?.id
  const canSend =
    Boolean(draft.trim()) &&
    !streaming &&
    (child ||
      (current ? Boolean(conversation?.credentialId) : Boolean(keyValue)))
  const problemAlert = problem && (
    <Alert severity="error">{t(problem.code, { ...problem.params })}</Alert>
  )
  const endedAlert = (
    <Alert severity="info" role="status">
      {t('childSessionEnded')}
    </Alert>
  )
  /** The card that stands in for the conversation, for a child. */
  const gate = !child ? null : !learner ? (
    <LockedCard closed={problem?.code === 'childClosed'} />
  ) : !learner.assented ? (
    <AssentCard
      busy={gateBusy}
      problem={problemAlert}
      onAssent={() => void assent()}
    />
  ) : needsCode ? (
    <ParentCodeGate
      busy={gateBusy}
      problem={problemAlert ?? (ended && endedAlert)}
      onStart={startSession}
    />
  ) : null

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      keepMounted
      slotProps={{
        paper: {
          'aria-labelledby': 'assistant-title',
          sx: {
            width: fullScreen ? '100%' : drawerWidth,
            maxWidth: '100%',
            bgcolor: 'background.default',
          },
        },
      }}
    >
      <Stack sx={{ height: '100%', minHeight: 0 }}>
        <Stack
          component="header"
          direction="row"
          spacing={2}
          sx={{
            alignItems: 'center',
            px: { xs: 3, lg: 5 },
            py: 3,
            bgcolor: 'background.paper',
          }}
        >
          {fullScreen && (
            <IconButton onClick={onClose} aria-label={t('close')}>
              <ArrowBack />
            </IconButton>
          )}
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              textAlign: fullScreen ? 'center' : 'left',
            }}
          >
            <Typography id="assistant-title" component="h2" variant="h5">
              {t('title')}
            </Typography>
            <Typography
              color="text.secondary"
              sx={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {t('about', { context })}
            </Typography>
          </Box>
          {!fullScreen && (
            <IconButton onClick={onClose} aria-label={t('close')}>
              <Close />
            </IconButton>
          )}
        </Stack>
        <Stack
          direction="row"
          spacing={2}
          sx={{
            px: { xs: 3, lg: 5 },
            py: 3,
            bgcolor: 'background.paper',
            borderTop: 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <InfoOutlined color="info" fontSize="small" sx={{ mt: '2px' }} />
          <Stack spacing={1}>
            <Typography variant="body2">
              {t(child ? 'childTransparency' : 'transparency')}
            </Typography>
            {child && <ChildHelpLinks onNavigate={onClose} />}
          </Stack>
        </Stack>
        {!child && (
          <Stack spacing={2} sx={{ px: { xs: 3, lg: 5 }, py: 3 }}>
            {/* Key and model on two lines: on one, the labels overlap (design.md). */}
            <Stack spacing={3} sx={{ pt: 1 }}>
              <NativeSelectField
                id="assistant-key"
                label={t('key')}
                size="small"
                value={keyValue}
                disabled={Boolean(conversation) || Boolean(streaming)}
                onChange={(event) => setCredentialId(event.target.value)}
              >
                {conversation && !conversation.credentialId && (
                  <option value="">{t('keyGone')}</option>
                )}
                {keys.map((key) => (
                  <option key={key.id} value={key.id}>
                    {key.label}
                  </option>
                ))}
              </NativeSelectField>
              <NativeSelectField
                id="assistant-model"
                label={t('model')}
                size="small"
                value={conversation ? conversation.model : model}
                disabled={Boolean(conversation) || Boolean(streaming)}
                onChange={(event) => setModel(event.target.value as AgentModel)}
              >
                {(conversation &&
                !agentModels.includes(conversation.model as AgentModel)
                  ? [conversation.model, ...agentModels]
                  : agentModels
                ).map((id) => (
                  <option key={id} value={id}>
                    {agentModels.includes(id as AgentModel)
                      ? t(`model_${id}`)
                      : id}
                  </option>
                ))}
              </NativeSelectField>
            </Stack>
            <Stack
              direction="row"
              spacing={2}
              sx={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
              useFlexGap
            >
              <Button
                size="small"
                disabled={!current || Boolean(streaming)}
                onClick={() => {
                  setChosen(null)
                  setProblem(null)
                  input.current?.focus()
                }}
              >
                {t('newConversation')}
              </Button>
              <Button
                size="small"
                color="error"
                disabled={!current || Boolean(streaming)}
                onClick={() => setClearing(true)}
              >
                {t('clear')}
              </Button>
            </Stack>
          </Stack>
        )}
        {child && !gate && !ended && (
          <Stack sx={{ px: { xs: 3, lg: 5 }, pt: 3, alignItems: 'flex-start' }}>
            <Button
              size="small"
              disabled={!current || Boolean(streaming)}
              onClick={() => {
                setChosen(null)
                setProblem(null)
                input.current?.focus()
              }}
            >
              {t('newSession')}
            </Button>
          </Stack>
        )}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            px: { xs: 3, lg: 5 },
            pb: 3,
          }}
        >
          {gate}
          {!gate && (
            <>
              <QueryState
                loading={loading}
                loadingText={t('loading')}
                error={detail.error ?? conversations.error}
                fetching={detail.isFetching}
                retry={() =>
                  void (current ? detail.refetch() : conversations.refetch())
                }
              />
              {notice && (
                <Alert severity="success" role="status" sx={{ mb: 3 }}>
                  {notice}
                </Alert>
              )}
              {!messages.length && !loading && (
                <Typography color="text.secondary" sx={{ py: 4 }}>
                  {t(child ? 'childEmpty' : 'empty')}
                </Typography>
              )}
              <Stack
                component="ol"
                role="log"
                aria-live="polite"
                aria-busy={Boolean(streaming)}
                aria-label={t('conversation')}
                spacing={4}
                sx={{ m: 0, p: 0 }}
              >
                {messages.map((message) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    resumable={
                      message.id === lastId &&
                      !streaming &&
                      sessionOpen &&
                      Boolean(conversation?.credentialId)
                    }
                    onResume={resume}
                    live={live[message.id]}
                  />
                ))}
              </Stack>
              {streaming && (
                <Typography sx={{ ...monoNoteSx, mt: 3 }} color="info.main">
                  {t('writing')}
                </Typography>
              )}
            </>
          )}
        </Box>
        {/* A closed session stays readable, with no field to write in. */}
        {!gate && ended && (
          <Box sx={{ px: { xs: 3, lg: 5 }, pb: 3 }}>
            <SessionEndedCard
              onRestart={() => {
                setChosen(null)
                setProblem(null)
              }}
            />
          </Box>
        )}
        {!gate && !ended && (
          <Stack
            component="form"
            onSubmit={submit}
            spacing={2}
            sx={{
              px: { xs: 3, lg: 5 },
              py: 3,
              bgcolor: 'background.paper',
              borderTop: 1,
              borderColor: 'divider',
            }}
          >
            {problemAlert}
            <TextField
              id="assistant-input"
              label={t('input')}
              placeholder={t('placeholder')}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              multiline
              minRows={2}
              maxRows={6}
              inputRef={input}
              slotProps={{
                htmlInput: {
                  maxLength: child
                    ? maxChildMessageLength
                    : maxAgentMessageLength,
                },
                formHelperText: { sx: monoNoteSx },
              }}
              helperText={t('privacy')}
            />
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Button
                type="submit"
                variant="contained"
                disabled={!canSend}
                sx={{ flex: 1 }}
              >
                {t('send')}
              </Button>
              <Button
                variant="outlined"
                startIcon={<StopOutlined />}
                disabled={!streaming?.id}
                onClick={() => void stop()}
              >
                {t('stop')}
              </Button>
            </Stack>
            {usage.data && (
              <Typography sx={monoNoteSx} color="text.secondary">
                {t('usage', usage.data)}
              </Typography>
            )}
          </Stack>
        )}
      </Stack>
      <Dialog
        open={clearing}
        onClose={() => setClearing(false)}
        aria-labelledby="assistant-clear-title"
      >
        <DialogTitle id="assistant-clear-title">{t('clearTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText>{t('clearHelp')}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setClearing(false)}>
            {t('common:cancel')}
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => void clear()}
          >
            {t('clear')}
          </Button>
        </DialogActions>
      </Dialog>
    </Drawer>
  )
}
