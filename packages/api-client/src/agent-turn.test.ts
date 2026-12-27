import { describe, expect, it } from 'vitest'
import {
  childGate,
  childReachable,
  childTurnOutcome,
  isEnded,
  streamingPoll,
  streamingPollMs,
  toolCallMessage,
  upsertMessages,
  withToolEvent,
} from './agent-turn'
import type { AgentMessage } from './index'
import { problemOf, ApiError } from './index'

const message = (id: string, fields: Partial<AgentMessage> = {}) =>
  ({
    id,
    role: 'ASSISTANT',
    content: '',
    status: 'COMPLETE',
    failure: null,
    toolCalls: [],
    inputTokens: null,
    outputTokens: null,
    createdAt: '2026-12-27T09:00:00.000Z',
    ...fields,
  }) as AgentMessage

describe('assistant turn', () => {
  it('puts a message in place or adds it at the end', () => {
    const first = message('a')
    const changed = message('a', { content: 'neuf' })
    expect(upsertMessages([first], changed, message('b'))).toEqual([
      changed,
      message('b'),
    ])
  })

  it('reads a turn that streams elsewhere for 90 s at most', () => {
    const now = Date.parse('2026-12-27T09:00:10.000Z')
    const streaming = [message('a', { status: 'STREAMING' })]
    expect(streamingPoll(streaming, now)).toBe(2000)
    expect(streamingPoll(streaming, now + streamingPollMs)).toBe(false)
    expect(streamingPoll([message('a')], now)).toBe(false)
  })

  it('tells an ended answer', () => {
    expect(isEnded({ status: 'STOPPED' })).toBe(true)
    expect(isEnded({ status: 'FAILED' })).toBe(true)
    expect(isEnded({ status: 'COMPLETE' })).toBe(false)
  })

  it('names a call by its translation keys', () => {
    expect(toolCallMessage({ name: 'lesson_read', status: 'running' })).toEqual(
      { key: 'tool_lesson_read_running' },
    )
    expect(toolCallMessage({ name: 'lesson_read', status: 'refused' })).toEqual(
      { key: 'toolRefused', target: 'toolTarget_lesson_read' },
    )
    expect(toolCallMessage({ name: 'unknown', status: 'error' })).toEqual({
      key: 'toolFailed',
      target: 'toolTarget_unknown',
    })
  })

  it('follows the calls of a turn and keeps their results', () => {
    const running = withToolEvent(undefined, {
      type: 'tool',
      id: 'c1',
      name: 'project_missing',
      status: 'running',
    })
    const missing = { projectId: 'p', lines: [] }
    const done = withToolEvent(running, {
      type: 'tool',
      id: 'c1',
      name: 'project_missing',
      status: 'ok',
      missing,
    })
    expect(done.calls).toEqual([
      { id: 'c1', name: 'project_missing', status: 'ok' },
    ])
    expect(done.missing).toEqual([missing])
    expect(done.proposals).toEqual([])
  })

  it('tells the problem of an error of the client', () => {
    expect(problemOf(new ApiError('DAILY_LIMIT', 429, { limit: 5 }))).toEqual({
      code: 'errors:DAILY_LIMIT',
      params: { limit: 5 },
    })
    expect(problemOf(new Error('x'))).toEqual({
      code: 'errors:INTERNAL_ERROR',
      params: undefined,
    })
  })
})

describe('child gate', () => {
  const open = {
    problem: undefined,
    current: 'c1',
    loading: false,
    sessionOpen: true,
    listed: true,
  }
  const granted = (mode: 'WITH_ADULT' | 'AUTONOMOUS', assented = true) => ({
    mode,
    assented,
    noticeVersion: 'v1',
  })

  it('lets an adult through', () => {
    expect(childReachable(undefined)).toBe(true)
    expect(childGate({ ...open, learner: undefined })).toEqual({
      ended: false,
      card: null,
    })
  })

  it('locks a closed assistant and asks the agreement first', () => {
    expect(childReachable(null)).toBe(false)
    expect(childGate({ ...open, learner: null }).card).toBe('locked')
    expect(childReachable(granted('AUTONOMOUS', false))).toBe(false)
    expect(
      childGate({ ...open, learner: granted('AUTONOMOUS', false) }).card,
    ).toBe('assent')
    expect(childReachable(granted('AUTONOMOUS'))).toBe(true)
  })

  it('asks the parent code for a new or closed session only', () => {
    const learner = granted('WITH_ADULT')
    expect(childGate({ ...open, learner }).card).toBeNull()
    expect(childGate({ ...open, learner, current: null }).card).toBe('code')
    expect(childGate({ ...open, learner, sessionOpen: false })).toMatchObject({
      card: 'code',
      ended: true,
    })
    // Not before the list or the conversation is read.
    expect(
      childGate({ ...open, learner, current: null, listed: false }).card,
    ).toBeNull()
    expect(
      childGate({ ...open, learner, sessionOpen: false, loading: true }),
    ).toMatchObject({ card: null, ended: false })
  })

  it('ends a session alone without asking any code', () => {
    const learner = granted('AUTONOMOUS')
    expect(childGate({ ...open, learner, sessionOpen: false })).toEqual({
      ended: true,
      card: null,
    })
    expect(
      childGate({
        ...open,
        learner,
        current: null,
        problem: 'childSessionEnded',
      }).ended,
    ).toBe(true)
  })
})

describe('child turn outcome', () => {
  it('tells a closed assistant and a closed session, for a child only', () => {
    expect(childTurnOutcome(true, { failure: 'ACCESS_LOST' })).toEqual({
      closed: true,
      sessionClosed: false,
    })
    expect(childTurnOutcome(true, { code: 'PRIVILEGE_REQUIRED' }).closed).toBe(
      true,
    )
    expect(childTurnOutcome(true, { code: 'SESSION_CLOSED' })).toEqual({
      closed: false,
      sessionClosed: true,
    })
    expect(childTurnOutcome(true, { failure: null })).toEqual({
      closed: false,
      sessionClosed: false,
    })
    expect(childTurnOutcome(false, { failure: 'ACCESS_LOST' })).toEqual({
      closed: false,
      sessionClosed: false,
    })
  })
})
