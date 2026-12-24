import { render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient } from '@tanstack/react-query'
import { ApiError, ConflictError } from '@promethee/api-client'
import { App } from './App'
import { createNetworkStatus } from './network'
import {
  homeReads,
  info,
  mockApi,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
} from './test/api'
import type { Reply } from './test/api'
import { appState, pullToRefresh } from './test/screen'
import { multiScreen } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

afterEach(() => jest.restoreAllMocks())

const offlineNotice = /^Pas de réseau/

/** Home, whose every request fails while the phone has no network. */
function homeServer() {
  const network = { online: true }
  const routes: Record<string, Reply> = {
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    'GET /me/resume': resume,
  }
  const calls = mockApi(
    Object.fromEntries(
      Object.entries(routes).map(([route, reply]) => [
        route,
        () => {
          if (!network.online) throw new TypeError('Network request failed')
          return reply
        },
      ]),
    ),
  )
  return { calls, network }
}

it(
  'tells a lost network without hiding what was read, until a request succeeds',
  async () => {
    const { network } = homeServer()
    await render(<App server={server} retry={false} />)
    expect(await screen.findByText('Tracer un rectangle')).toBeOnTheScreen()
    expect(screen.queryByText(offlineNotice)).toBeNull()

    network.online = false
    await pullToRefresh()
    // The notice is a polite status, not an alert, and the card stays.
    expect(await screen.findByText(offlineNotice)).toBeOnTheScreen()
    expect(screen.queryByRole('alert', { name: offlineNotice })).toBeNull()
    expect(screen.getByText('Tracer un rectangle')).toBeOnTheScreen()

    network.online = true
    await pullToRefresh()
    await waitFor(() => expect(screen.queryByText(offlineNotice)).toBeNull())
  },
  multiScreen,
)

it(
  'asks again what failed when the app comes back to the foreground',
  async () => {
    const comeBack = appState()
    const { calls, network } = homeServer()
    await render(<App server={server} retry={false} />)
    expect(await screen.findByText('Tracer un rectangle')).toBeOnTheScreen()

    network.online = false
    await pullToRefresh()
    expect(await screen.findByText(offlineNotice)).toBeOnTheScreen()
    const alerts = screen.getAllByRole('alert').length
    // Still offline: the notice stays after the probe, sent outside the
    // cache. The profile already read stays, without an error of its own.
    const probes = sentTo(calls, 'GET', '/info').length
    const profileReads = sentTo(calls, 'GET', '/me').length
    await comeBack()
    await waitFor(() =>
      expect(sentTo(calls, 'GET', '/info')).toHaveLength(probes + 1),
    )
    expect(screen.getByText(offlineNotice)).toBeOnTheScreen()
    expect(sentTo(calls, 'GET', '/me')).toHaveLength(profileReads)
    expect(screen.getAllByRole('alert')).toHaveLength(alerts)
    expect(screen.queryByRole('button', { name: 'Se déconnecter' })).toBeNull()
    expect(
      screen.getByRole('header', { name: 'Bonjour Louve !' }),
    ).toBeOnTheScreen()

    network.online = true
    await comeBack()
    await waitFor(() => expect(screen.queryByText(offlineNotice)).toBeNull())
    // The resume card that failed was read again.
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  },
  multiScreen,
)

describe('network status', () => {
  it('turns offline on a network error only, and back on any reply', () => {
    const network = createNetworkStatus()
    const changes = jest.fn()
    network.subscribe(changes)
    network.settled(network.start(), new ApiError('NETWORK_ERROR'))
    expect(network.isOffline()).toBe(true)
    // A file refused on the phone tells nothing about the network.
    network.settled(network.start(), new ApiError('INVALID_ARTIFACT'))
    network.settled(network.start(), new Error('bug'))
    expect(network.isOffline()).toBe(true)
    // An error from the API is a reply: the workshop answers.
    network.settled(network.start(), new ConflictError({}))
    expect(network.isOffline()).toBe(false)
    network.settled(network.start(), new ApiError('NETWORK_ERROR'))
    network.settled(network.start())
    expect(network.isOffline()).toBe(false)
    expect(changes).toHaveBeenCalledTimes(4)
  })

  it('ignores the late failure of a request sent before the last reply', async () => {
    const network = createNetworkStatus()
    const queries = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    network.watch(queries)
    let fail: (error: Error) => void = () => {}
    const slow = queries.fetchQuery({
      queryKey: ['slow'],
      queryFn: () => new Promise((_resolve, reject) => (fail = reject)),
    })
    // Sent after the slow read, a write and a read get their replies.
    await queries
      .getMutationCache()
      .build(queries, { mutationFn: async () => 'saved' })
      .execute(undefined)
    await queries.fetchQuery({ queryKey: ['fast'], queryFn: async () => 1 })
    expect(network.isOffline()).toBe(false)
    fail(new ApiError('NETWORK_ERROR'))
    await expect(slow).rejects.toThrow('NETWORK_ERROR')
    expect(network.isOffline()).toBe(false)
    // A write of the app in the cache is no reply.
    await expect(
      queries.fetchQuery({
        queryKey: ['lost'],
        queryFn: () => Promise.reject(new ApiError('NETWORK_ERROR')),
      }),
    ).rejects.toThrow()
    queries.setQueryData(['lost'], 2)
    expect(network.isOffline()).toBe(true)
    // A failed write sent after the last reply tells the network is lost.
    network.settled(network.start())
    await expect(
      queries
        .getMutationCache()
        .build(queries, {
          mutationFn: () => Promise.reject(new ApiError('NETWORK_ERROR')),
        })
        .execute(undefined),
    ).rejects.toThrow()
    expect(network.isOffline()).toBe(true)
    // The probe answers.
    await network.probe(async () => 'info')
    expect(network.isOffline()).toBe(false)
    await network.probe(() => Promise.reject(new ApiError('NETWORK_ERROR')))
    expect(network.isOffline()).toBe(true)
    queries.clear()
  })
})
