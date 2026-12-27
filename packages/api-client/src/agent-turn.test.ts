import { describe, expect, it } from 'vitest'
import {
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
