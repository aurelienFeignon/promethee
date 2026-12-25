// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, waitFor } from '@testing-library/react'
import { useQuery } from '@tanstack/react-query'
import type { QueryKey } from '@tanstack/react-query'
import { ApiError, createApiClient } from '@promethee/api-client'
import {
  maxReopenDelayMs,
  reopenDelay,
  reopenDelayMs,
  useRealtimeEvents,
} from './useRealtimeEvents'
import {
  FakeEventSource,
  parent,
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { uuid } from '../../test/library-fixtures'
import { inventoryKey, inventoryPickerKey } from '../inventory/useInventory'
import { materialsKey } from '../materials/useMaterials'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const projectId = uuid(100)
const otherProjectId = uuid(101)
const paths = {
  projects: '/projects',
  board: `/projects/${projectId}/tasks`,
  otherBoard: `/projects/${otherProjectId}/tasks`,
  files: `/projects/${projectId}/artifacts`,
}

const sessionKey = ['session']

/**
 * Mounts the session and project queries of the web app next to the
 * realtime hook, which listens while the session holds a profile.
 */
function Probe() {
  const client = createApiClient({ getLanguage: () => 'fr' })
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      try {
        return await client.getProfile(signal)
      } catch (error) {
        if (error instanceof ApiError && error.code === 'UNAUTHENTICATED')
          return null
        throw error
      }
    },
  })
  useRealtimeEvents({
    userId: session.data?.id,
    url: client.eventsUrl(),
    sessionKey,
  })
  useQuery({
    queryKey: ['projects', learner.id, 1],
    queryFn: ({ signal }) => client.listProjects(1, signal),
  })
  useQuery({
    queryKey: ['project-board', learner.id, projectId],
    queryFn: ({ signal }) => client.getProjectBoard(projectId, signal),
  })
  useQuery({
    queryKey: ['project-board', learner.id, otherProjectId],
    queryFn: ({ signal }) => client.getProjectBoard(otherProjectId, signal),
  })
  useQuery({
    queryKey: ['project-artifacts', learner.id, projectId],
    queryFn: ({ signal }) => client.listProjectArtifacts(projectId, signal),
  })
  return null
}

async function renderProbe(
  me: () => Promise<object> | object = () => ({ body: learner }),
) {
  const api = mockApi({
    'GET /me': me,
    'GET /projects': { body: { entries: [], hasMore: false } },
    [`GET ${paths.board}`]: { body: { tasks: [], assignees: [] } },
    [`GET ${paths.otherBoard}`]: { body: { tasks: [], assignees: [] } },
    [`GET ${paths.files}`]: { body: { entries: [] } },
  })
  const view = await renderWithProviders(<Probe />)
  const counts = () =>
    Object.fromEntries(
      Object.entries(paths).map(([name, path]) => [
        name,
        api.calls.filter((call) => call.path === path).length,
      ]),
    )
  await waitFor(() => {
    expect(counts()).toEqual({
      projects: 1,
      board: 1,
      otherBoard: 1,
      files: 1,
    })
    expect(FakeEventSource.instances).toHaveLength(1)
  })
  const sessionChecks = () =>
    api.calls.filter((call) => call.path === '/me').length
  return {
    ...view,
    counts,
    sessionChecks,
    source: FakeEventSource.instances[0]!,
  }
}

it('opens one stream with the session cookie', async () => {
  const { source } = await renderProbe()
  expect(FakeEventSource.instances).toHaveLength(1)
  expect(source.url).toBe('/api/v1/events')
  expect(source.init).toEqual({ withCredentials: true })
})

it('refreshes only the queries named by each notice', async () => {
  const { counts, source } = await renderProbe()
  source.open()

  source.send(
    JSON.stringify({
      type: 'task.changed',
      projectId,
      taskId: uuid(1),
      version: 2,
      by: parent.id,
    }),
  )
  await waitFor(() => expect(counts().board).toBe(2))

  source.send(
    JSON.stringify({ type: 'project.created', projectId, by: parent.id }),
  )
  await waitFor(() => expect(counts().projects).toBe(2))

  source.send(
    JSON.stringify({
      type: 'project.artifacts.changed',
      projectId,
      by: parent.id,
    }),
  )
  await waitFor(() => expect(counts().files).toBe(2))
  expect(counts()).toEqual({ projects: 2, board: 2, otherBoard: 1, files: 2 })

  // The end of an assistant turn refreshes the assistant's queries only.
  source.send(
    JSON.stringify({
      type: 'agent.message.completed',
      conversationId: uuid(2),
      messageId: uuid(3),
      by: parent.id,
    }),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(counts()).toEqual({ projects: 2, board: 2, otherBoard: 1, files: 2 })
})

it('ignores messages that are not valid notices', async () => {
  const { counts, source } = await renderProbe()
  source.open()

  source.send('not json')
  source.send(JSON.stringify({ type: 'project.deleted', projectId }))
  source.send(
    JSON.stringify({ type: 'task.changed', projectId, by: parent.id }),
  )
  source.send(
    JSON.stringify({ type: 'project.created', projectId, by: parent.id }),
  )

  await waitFor(() => expect(counts().projects).toBe(2))
  expect(counts()).toEqual({ projects: 2, board: 1, otherBoard: 1, files: 1 })
})

it('refreshes every active query after a reconnection', async () => {
  const { counts, source } = await renderProbe()
  source.open()
  source.fail()
  expect(counts()).toEqual({ projects: 1, board: 1, otherBoard: 1, files: 1 })

  source.open()

  await waitFor(() =>
    expect(counts()).toEqual({
      projects: 2,
      board: 2,
      otherBoard: 2,
      files: 2,
    }),
  )
})

it('checks the session, then opens a new stream when the browser gives up', async () => {
  const { counts, sessionChecks, source } = await renderProbe()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  source.fail(true)

  await vi.advanceTimersByTimeAsync(reopenDelayMs - 1)
  expect(sessionChecks()).toBe(1)
  expect(FakeEventSource.instances).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(1)
  await vi.waitFor(() => expect(FakeEventSource.instances).toHaveLength(2))
  expect(sessionChecks()).toBe(2)
  vi.useRealTimers()

  FakeEventSource.instances[1]!.open()
  await waitFor(() => expect(counts().otherBoard).toBe(2))
})

it('stops reopening once the session has ended', async () => {
  let signedIn = true
  const { sessionChecks, source } = await renderProbe(() =>
    signedIn ? { body: learner } : apiError('UNAUTHENTICATED', 401),
  )
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  signedIn = false
  source.fail(true)

  await vi.advanceTimersByTimeAsync(reopenDelayMs)
  await vi.waitFor(() => expect(sessionChecks()).toBe(2))
  await vi.advanceTimersByTimeAsync(maxReopenDelayMs * 2)

  expect(FakeEventSource.instances).toHaveLength(1)
  expect(sessionChecks()).toBe(2)
})

it('backs off on repeated refusals and starts over after an accepted stream', async () => {
  const { source } = await renderProbe()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const reopened = async (count: number) =>
    vi.waitFor(() => expect(FakeEventSource.instances).toHaveLength(count))

  source.fail(true)
  await vi.advanceTimersByTimeAsync(reopenDelayMs)
  await reopened(2)
  FakeEventSource.instances[1]!.fail(true)
  await vi.advanceTimersByTimeAsync(2 * reopenDelayMs - 1)
  expect(FakeEventSource.instances).toHaveLength(2)
  await vi.advanceTimersByTimeAsync(1)
  await reopened(3)

  FakeEventSource.instances[2]!.open()
  FakeEventSource.instances[2]!.fail(true)
  await vi.advanceTimersByTimeAsync(reopenDelayMs)
  await reopened(4)
})

it('doubles the reopening delay up to five minutes', () => {
  expect([1, 2, 3, 6, 7, 20].map(reopenDelay)).toEqual([
    5_000, 10_000, 20_000, 160_000, 300_000, 300_000,
  ])
  expect(maxReopenDelayMs).toBe(300_000)
})

it('opens nothing when unmounted during the session check', async () => {
  const pending = deferred<object>()
  let held = false
  const { source, unmount } = await renderProbe(() =>
    held ? pending.promise : { body: learner },
  )
  held = true
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  source.fail(true)
  await vi.advanceTimersByTimeAsync(reopenDelayMs)

  unmount()
  pending.resolve({ body: learner })
  await vi.advanceTimersByTimeAsync(maxReopenDelayMs)

  expect(FakeEventSource.instances).toHaveLength(1)
})

it('closes the stream on unmount', async () => {
  const { source, unmount } = await renderProbe()
  source.open()

  unmount()

  expect(source.readyState).toBe(FakeEventSource.CLOSED)
})

it('cancels a pending reopening on unmount', async () => {
  const { source, unmount } = await renderProbe()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  source.fail(true)

  unmount()
  vi.advanceTimersByTime(reopenDelayMs)

  expect(FakeEventSource.instances).toHaveLength(1)
})

it('opens no stream without a signed-in profile', async () => {
  mockApi({})
  function Anonymous() {
    useRealtimeEvents({ userId: undefined, url: '/api/v1/events', sessionKey })
    return null
  }
  await renderWithProviders(<Anonymous />)
  expect(FakeEventSource.instances).toHaveLength(0)
})

it('refreshes the inventory and the bills of materials named by each notice', async () => {
  mockApi({})
  const reads = {
    inventory: 0,
    history: 0,
    picker: 0,
    materials: 0,
    otherMaterials: 0,
    board: 0,
  }
  type Read = keyof typeof reads
  const queries: Record<Read, QueryKey> = {
    inventory: [...inventoryKey(learner.id), 'list', 1],
    history: [...inventoryKey(learner.id), 'history', uuid(1), 1],
    picker: [...inventoryPickerKey(learner.id), ''],
    materials: materialsKey(learner.id, projectId),
    otherMaterials: materialsKey(learner.id, otherProjectId),
    board: ['project-board', learner.id, projectId],
  }
  function Counted({ name }: { name: Read }) {
    useQuery({
      queryKey: queries[name],
      queryFn: () => {
        reads[name]++
        return null
      },
    })
    return null
  }
  function Workshop() {
    useRealtimeEvents({ userId: learner.id, url: '/api/v1/events', sessionKey })
    return Object.keys(queries).map((name) => (
      <Counted key={name} name={name as Read} />
    ))
  }
  await renderWithProviders(<Workshop />)
  const once = Object.fromEntries(Object.keys(reads).map((name) => [name, 1]))
  await waitFor(() => expect(reads).toEqual(once))
  const source = FakeEventSource.instances[0]!
  source.open()

  // A line of one bill changed: only that bill is read again.
  source.send(
    JSON.stringify({
      type: 'project.materials.changed',
      projectId,
      by: parent.id,
    }),
  )
  await waitFor(() => expect(reads.materials).toBe(2))
  expect(reads).toEqual({ ...once, materials: 2 })

  // A stock changed, by the inventory or a consumption: the lists, the
  // selector and every bill are read again.
  const stock = { inventory: 1, history: 1, picker: 1, otherMaterials: 1 }
  for (const [count, notice] of [
    { type: 'inventory.changed', itemId: uuid(1), by: parent.id },
    { type: 'project.materials.consumed', projectId, by: parent.id },
  ].entries()) {
    source.send(JSON.stringify(notice))
    const expected = Object.fromEntries(
      Object.entries(stock).map(([name, value]) => [name, value + count + 1]),
    )
    await waitFor(() =>
      expect(reads).toEqual({
        ...expected,
        materials: 3 + count,
        board: 1,
      }),
    )
  }
})
