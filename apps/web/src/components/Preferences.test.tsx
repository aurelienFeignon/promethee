// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { languageStorageKey, Preferences } from './Preferences'
import { renderWithProviders } from '../test/render'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('switches the interface language and remembers it', async () => {
  const { i18n } = await renderWithProviders(<Preferences />)
  const language = screen.getByRole<HTMLSelectElement>('combobox', {
    name: 'Langue',
  })
  expect(language.value).toBe('fr')
  expect(
    within(language)
      .getAllByRole('option')
      .map(({ textContent }) => textContent),
  ).toEqual(['Français', 'Anglais'])

  await userEvent.selectOptions(language, 'en')
  expect(localStorage.getItem(languageStorageKey)).toBe('en')
  expect(i18n.language).toBe('en')
  const english = await screen.findByRole<HTMLSelectElement>('combobox', {
    name: 'Language',
  })
  expect(english.value).toBe('en')
  expect(screen.getByRole('combobox', { name: 'Theme' })).toBeTruthy()
})

it('changes the colour theme', async () => {
  await renderWithProviders(<Preferences compact />)
  const theme = screen.getByRole<HTMLSelectElement>('combobox', {
    name: 'Thème',
  })
  expect(theme.value).toBe('dark')
  expect(
    within(theme)
      .getAllByRole('option')
      .map(({ textContent }) => textContent),
  ).toEqual(['Clair', 'Sombre', 'Système'])

  await userEvent.selectOptions(theme, 'light')
  expect(theme.value).toBe('light')
  expect(document.documentElement.classList.contains('light')).toBe(true)
})
