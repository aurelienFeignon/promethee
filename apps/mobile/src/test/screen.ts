import { AppState } from 'react-native'
import { act, fireEvent, screen } from '@testing-library/react-native'

/** Pull-to-refresh control of the page, held by its scroll view. */
export function pullControl() {
  let node = screen.getByText('Prométhée').parent
  while (node && !node.props.refreshControl) node = node.parent
  return node!.props.refreshControl as {
    props: { refreshing: boolean; onRefresh: () => void }
  }
}

/** Pulls the page down, as a finger would. */
export const pullToRefresh = () =>
  act(async () => pullControl().props.onRefresh())

/** Changes of the app state, sent to the listeners the app registered. */
export function appState() {
  const listeners: ((status: string) => void)[] = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _event: string,
    listener: (status: string) => void,
  ) => {
    listeners.push(listener)
    return { remove: jest.fn() }
  }) as never)
  const send = (status: string) =>
    act(async () => listeners.forEach((listener) => listener(status)))
  /** The app goes to the background, then comes back. */
  return async () => {
    await send('background')
    await send('active')
  }
}

type Fiber = {
  memoizedProps?: { onPress?: unknown }
  return: Fiber | null
}

/**
 * Two taps before the screen renders again, as a hurried finger: the
 * `onPress` of the pressable runs twice in the same act.
 */
export async function doubleTap(
  element: Parameters<typeof fireEvent.press>[0],
) {
  let fiber = (element as unknown as { unstable_fiber: Fiber | null })
    .unstable_fiber
  while (fiber && typeof fiber.memoizedProps?.onPress !== 'function')
    fiber = fiber.return
  const onPress = fiber!.memoizedProps!.onPress as () => void
  await act(async () => {
    onPress()
    onPress()
  })
}
