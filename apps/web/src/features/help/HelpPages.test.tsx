// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { AiDataPage, EmergencyPage } from './HelpPages'

afterEach(cleanup)

it('sends the child to its adult, then to free numbers', async () => {
  await renderWithProviders(<EmergencyPage />)
  expect(
    screen.getByRole('heading', { level: 1, name: 'Urgences' }),
  ).toBeTruthy()
  expect(screen.getByText('Va voir ton adulte maintenant.')).toBeTruthy()
  const calls = screen
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
  expect(calls).toEqual(['tel:15', 'tel:112', 'tel:119', 'tel:3114'])
  expect(
    screen.getByRole('link', {
      name: 'Appeler le 119 : Allô Enfance en danger, si quelqu’un te fait du mal ou te fait peur',
    }),
  ).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u)
})

it('states what the assistant sends and keeps, in English too', async () => {
  await renderWithProviders(<AiDataPage />, { language: 'en' })
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'The assistant, AI and data',
    }),
  ).toBeTruthy()
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6)
  expect(screen.getByText(/only\. Email addresses|an age range/)).toBeTruthy()
  expect(screen.getByText(/up to 7 years/)).toBeTruthy()
  expect(screen.getByText(/never says that a gesture is safe/)).toBeTruthy()
})
