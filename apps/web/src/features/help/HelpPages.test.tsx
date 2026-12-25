// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { AiDataPage, EmergencyPage } from './HelpPages'

afterEach(cleanup)

it('sends the child to its adult, then to free numbers, in their order', async () => {
  await renderWithProviders(<EmergencyPage />)
  expect(
    screen.getByRole('heading', { level: 1, name: 'Urgences' }),
  ).toBeTruthy()
  expect(screen.getByText('Va voir ton adulte maintenant.')).toBeTruthy()
  const calls = screen
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
  expect(calls).toEqual([
    'tel:18',
    'tel:15',
    'tel:112',
    'sms:114',
    'tel:119',
    'tel:3114',
  ])
  expect(
    screen.getByRole('link', {
      name: 'Appeler le 119 : Allô Enfance en danger, si quelqu’un te fait du mal ou te fait peur, même ton adulte',
    }),
  ).toBeTruthy()
  expect(
    screen.getByRole('link', {
      name: 'Écrire au 114 : Urgences par SMS, tchat ou visio, si tu ne peux pas parler ou entendre',
    }),
  ).toBeTruthy()
  // What to do while help comes, and the date of the check.
  expect(screen.getByText('Fumée ou feu : sors de la pièce.')).toBeTruthy()
  expect(
    screen.getByText(
      'Brûlure : tout de suite sous l’eau du robinet, ni glacée ni chaude, 10 minutes.',
    ),
  ).toBeTruthy()
  expect(screen.getByText('Numéros vérifiés le 25/12/2026.')).toBeTruthy()
  expect(screen.getByText(/^Si personne n’est avec toi/)).toBeTruthy()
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
  // Everything that leaves, the session and the workshop included.
  expect(screen.getByText(/the history of the session/)).toBeTruthy()
  expect(screen.getByText(/the inventory with its notes/)).toBeTruthy()
  expect(
    screen.getByText(/deletes each conversation after about 30 days/),
  ).toBeTruthy()
  expect(screen.getByText(/up to 7 years/)).toBeTruthy()
  expect(screen.getByText(/A backup of the workshop/)).toBeTruthy()
  // No guarantee it cannot hold.
  expect(screen.getByText(/It is instructed never to say/)).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/never says that a gesture/)
  expect(screen.getByText(/art\. 45/)).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/complies with/)
})
