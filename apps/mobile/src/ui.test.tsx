import { StyleSheet, Text } from 'react-native'
import { act, render, screen } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { createI18n } from '@promethee/i18n'
import {
  Field,
  Text as AppText,
  maxRefreshMs,
  Overline,
  Screen,
  SectionTitle,
  Title,
} from './components/ui'
import { pullControl, pullToRefresh } from './test/screen'

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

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

it('ignores a pull while the previous reload runs', async () => {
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
  await act(async () => jest.advanceTimersByTime(maxRefreshMs))
  // The spinner is gone, yet the reload still runs: no second one.
  await pullToRefresh()
  expect(reload).toHaveBeenCalledTimes(1)
  expect(pullControl().props.refreshing).toBe(false)
})

it('stops the spinner timer when the page goes away', async () => {
  const i18n = await createI18n('fr')
  jest.useFakeTimers()
  const { unmount } = await render(
    <I18nextProvider i18n={i18n}>
      <Screen
        title="Projets"
        onLanguage={() => {}}
        onRefresh={() => new Promise<never>(() => {})}
      >
        <Text>Contenu</Text>
      </Screen>
    </I18nextProvider>,
  )
  const set = jest.spyOn(globalThis, 'setTimeout')
  await pullToRefresh()
  const call = set.mock.calls.findIndex(([, delay]) => delay === maxRefreshMs)
  const timer = set.mock.results[call]!.value as unknown
  const clear = jest.spyOn(globalThis, 'clearTimeout')
  await unmount()
  expect(clear).toHaveBeenCalledWith(timer)
})

it('sets the titles in the heading face and any other text in the body face', async () => {
  const i18n = await createI18n('fr')
  await render(
    <I18nextProvider i18n={i18n}>
      <Screen title="Projets" onLanguage={() => {}}>
        <Title>Robot</Title>
        <SectionTitle>Matériel</SectionTitle>
        <AppText style={{ fontWeight: '700' }}>Trois vis</AppText>
        <Overline tone="primary">Reprendre</Overline>
        <Field label="Nom" value="Robot" />
      </Screen>
    </I18nextProvider>,
  )
  const face = (text: string) =>
    StyleSheet.flatten(screen.getByText(text).props.style).fontFamily
  expect(['Prométhée', 'Projets', 'Robot', 'Matériel'].map(face)).toEqual(
    Array(4).fill(designTokens.font.heading),
  )
  expect(face('Trois vis')).toBe(designTokens.font.body)
  expect(screen.getByText('Trois vis')).toHaveStyle({ fontWeight: '700' })
  // An overline shows capitals but reads the words as written.
  expect(screen.getByLabelText('Reprendre')).toHaveTextContent('REPRENDRE')
  expect(face('REPRENDRE')).toBe(designTokens.font.body)
  expect(screen.getByLabelText('Nom')).toHaveStyle({
    fontFamily: designTokens.font.body,
  })
})
