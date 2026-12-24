import { Text } from 'react-native'
import { act, render, screen } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { createI18n } from '@promethee/i18n'
import { maxRefreshMs, Screen } from './components/ui'
import { pullControl, pullToRefresh } from './test/screen'

afterEach(() => jest.useRealTimers())

it('stops the pull-to-refresh spinner of a reload that does not end', async () => {
  const i18n = await createI18n('fr')
  jest.useFakeTimers()
  const reload = jest.fn(() => new Promise<never>(() => {}))
  await render(
    <I18nextProvider i18n={i18n}>
      <Screen title="Projets" onLanguage={() => {}} onRefresh={reload}>
        <Text>Contenu</Text>
      </Screen>
    </I18nextProvider>,
  )
  await pullToRefresh()
  expect(reload).toHaveBeenCalledTimes(1)
  expect(pullControl().props.refreshing).toBe(true)
  await act(async () => jest.advanceTimersByTime(maxRefreshMs - 1))
  expect(pullControl().props.refreshing).toBe(true)
  await act(async () => jest.advanceTimersByTime(1))
  expect(pullControl().props.refreshing).toBe(false)
  expect(screen.getByText('Contenu')).toBeOnTheScreen()
})
