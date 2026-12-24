import { render, screen, waitFor } from '@testing-library/react-native'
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
    // Still offline: the notice stays after the probe.
    const profileReads = sentTo(calls, 'GET', '/me').length
    await comeBack()
    await waitFor(() =>
      expect(sentTo(calls, 'GET', '/me')).toHaveLength(profileReads + 1),
    )
    expect(screen.getByText(offlineNotice)).toBeOnTheScreen()

    network.online = true
    await comeBack()
    await waitFor(() => expect(screen.queryByText(offlineNotice)).toBeNull())
    // The resume card that failed was read again.
    expect(sentTo(calls, 'GET', '/me/resume').length).toBeGreaterThanOrEqual(3)
  },
  multiScreen,
)

describe('network status', () => {
  it('turns offline on a network error only, and back on any reply', () => {
    const network = createNetworkStatus()
    const changes = jest.fn()
    network.subscribe(changes)
    network.settled(new ApiError('NETWORK_ERROR'))
    expect(network.isOffline()).toBe(true)
    // A file refused on the phone tells nothing about the network.
    network.settled(new ApiError('INVALID_ARTIFACT'))
    network.settled(new Error('bug'))
    expect(network.isOffline()).toBe(true)
    // An error from the API is a reply: the workshop answers.
    network.settled(new ConflictError({}))
    expect(network.isOffline()).toBe(false)
    network.settled(new ApiError('NETWORK_ERROR'))
    network.settled()
    expect(network.isOffline()).toBe(false)
    expect(changes).toHaveBeenCalledTimes(4)
  })
})
