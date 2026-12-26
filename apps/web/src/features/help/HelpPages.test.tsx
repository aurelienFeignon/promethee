// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { AboutPage, AiDataPage, EmergencyPage } from './HelpPages'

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
      name: 'Écrire au 114 : Urgences par SMS, tchat ou visio, pour les personnes sourdes, malentendantes ou qui ont du mal à parler',
    }),
  ).toBeTruthy()
  // What to do at once, before the numbers, and the date of the check.
  const conduct = screen.getByRole('heading', {
    level: 2,
    name: 'Tout de suite',
  })
  expect(
    conduct.compareDocumentPosition(
      screen.getByText(/^Si personne n’est avec toi/),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  for (const line of [
    'Fumée ou feu : sors de la pièce. Ne reviens rien chercher.',
    'Pile bouton avalée, même peut-être : ne bois rien, ne mange rien, et ton adulte appelle le 15 tout de suite.',
    'Du mal à respirer : sors de la pièce, à l’air frais.',
    'Brûlure : tout de suite sous l’eau du robinet, ni glacée ni chaude, 10 minutes. Puis montre la brûlure à ton adulte.',
  ]) {
    const shown = screen.getByText(line)
    expect(
      shown.compareDocumentPosition(screen.getAllByRole('link')[0]!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      line,
    ).toBeTruthy()
  }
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
  expect(screen.getByText(/It is told never to say/)).toBeTruthy()
  expect(screen.getByText(/but it may miss some/)).toBeTruthy()
  expect(
    screen.getByText(/Prométhée also keeps the assistant closed by default/),
  ).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/never says that a gesture/)
  expect(screen.getByText(/art\. 45/)).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/complies with/)
})

it('names the sources and the licences of OpenSCAD, manifold-3d and the font', async () => {
  await renderWithProviders(<AboutPage />)
  expect(
    screen.getByRole('heading', { level: 1, name: 'À propos des gabarits 3D' }),
  ).toBeTruthy()
  expect(screen.getByText(/licence publique générale GNU \(GPL\)/)).toBeTruthy()
  expect(screen.getByText(/distribué sous la licence Apache 2\.0/)).toBeTruthy()
  expect(
    screen.getByText(/SIL Open Font License, version 1\.1 \(OFL 1\.1\)/),
  ).toBeTruthy()
  const links = screen
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
  expect(links).toEqual([
    'https://github.com/openscad/openscad/tree/openscad-2026.11-RC1',
    'https://github.com/openscad/openscad/blob/openscad-2026.11-RC1/COPYING',
    'https://github.com/elalish/manifold',
    'https://www.apache.org/licenses/LICENSE-2.0',
    'https://github.com/liberationfonts/liberation-fonts/releases/tag/2.1.5',
    'https://github.com/liberationfonts/liberation-fonts/blob/2.1.5/LICENSE',
  ])
})
