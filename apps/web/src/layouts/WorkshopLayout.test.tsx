// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WorkshopLayout } from './WorkshopLayout'
import { renderWithProviders } from '../test/render'

const scrollTo = vi.fn()

beforeEach(() => {
  scrollTo.mockClear()
  vi.stubGlobal('scrollTo', scrollTo)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderLayout(
  route = '/',
  props: Partial<Parameters<typeof WorkshopLayout>[0]> = {},
) {
  return renderWithProviders(
    <WorkshopLayout
      displayName="élise"
      role="CHILD"
      profileActions={<button type="button">Photo</button>}
      accountActions={<button type="button">Se déconnecter</button>}
      {...props}
    >
      <p>Contenu de la page</p>
    </WorkshopLayout>,
    { route },
  )
}

const navigations = () =>
  screen.getAllByRole('navigation', { name: 'Navigation de l’atelier' })

it('offers the same five sections in the sidebar and the bottom bar', async () => {
  const { container } = await renderLayout()
  expect(screen.getByText('Contenu de la page')).toBeTruthy()
  // On the narrow jsdom viewport only the bottom bar is exposed.
  expect(navigations()).toHaveLength(1)
  const all = Array.from(
    container.querySelectorAll<HTMLElement>(
      'nav[aria-label="Navigation de l’atelier"]',
    ),
  )
  expect(all).toHaveLength(2)
  for (const nav of all) {
    expect(
      within(nav)
        .getAllByRole('link', { hidden: true })
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Accueil', '/'],
      ['Parcours', '/paths'],
      ['Projets', '/projects'],
      ['Bibliothèque', '/library'],
      ['Progrès', '/progress'],
    ])
  }
})

it('keeps the English labels short enough for the bottom bar', async () => {
  await renderWithProviders(
    <WorkshopLayout
      displayName="Elise"
      role="CHILD"
      profileActions={null}
      accountActions={null}
    >
      <p>Page</p>
    </WorkshopLayout>,
    { language: 'en' },
  )
  const [bar] = screen.getAllByRole('navigation', {
    name: 'Workshop navigation',
  })
  expect(
    within(bar!)
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Home', 'Paths', 'Projects', 'Library', 'Progress'])
})

it.each([
  ['/', 'Accueil'],
  ['/paths/freecad/modules/discovery/lessons/first-sketch', 'Parcours'],
  ['/progress/history', 'Progrès'],
  ['/projects/42', 'Projets'],
  // The inventory is reached from the projects.
  ['/workshop/inventory', 'Projets'],
])('marks the section of %s as current', async (route, section) => {
  await renderLayout(route)
  for (const nav of navigations())
    expect(within(nav).getByRole('link', { current: 'page' }).textContent).toBe(
      section,
    )
  expect(screen.getByText(`Prométhée / ${section}`)).toBeTruthy()
})

it('falls back to the workshop name outside known sections', async () => {
  await renderLayout('/pathsfinder')
  expect(screen.getByText('Prométhée / Atelier Prométhée')).toBeTruthy()
  for (const nav of navigations())
    expect(within(nav).queryByRole('link', { current: 'page' })).toBeNull()
})

it('scrolls back to the top when the page changes', async () => {
  await renderLayout('/')
  expect(scrollTo).toHaveBeenCalledTimes(1)
  await userEvent.click(
    within(navigations()[0]!).getByRole('link', { name: 'Progrès' }),
  )
  expect(screen.getByText('Prométhée / Progrès')).toBeTruthy()
  expect(scrollTo).toHaveBeenCalledTimes(2)
  expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
})

it('opens the account dialog with the profile and its actions', async () => {
  await renderLayout('/', { role: 'PARENT' })
  const account = screen.getByRole('button', { name: 'Mon compte' })
  expect(account.textContent).toBe('ÉéliseProfil parent')

  await userEvent.click(account)
  const dialog = screen.getByRole('dialog', { name: 'Mon compte' })
  expect(within(dialog).getByRole('heading', { name: 'élise' })).toBeTruthy()
  expect(within(dialog).getByText('Profil parent')).toBeTruthy()
  expect(within(dialog).getByRole('button', { name: 'Photo' })).toBeTruthy()
  expect(within(dialog).getByRole('combobox', { name: 'Langue' })).toBeTruthy()
  expect(
    within(dialog).getByRole('button', { name: 'Se déconnecter' }),
  ).toBeTruthy()

  await userEvent.click(within(dialog).getByRole('button', { name: 'Fermer' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(account)

  await userEvent.click(account)
  await screen.findByRole('dialog')
  await userEvent.keyboard('{Escape}')
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('shows the profile photo instead of the initial', async () => {
  const { container } = await renderLayout('/', {
    photoSrc: 'data:image/jpeg;base64,aGVsbG8gd29ybGQ=',
  })
  const photo = container.querySelector('header img')
  expect(photo?.getAttribute('src')).toBe(
    'data:image/jpeg;base64,aGVsbG8gd29ybGQ=',
  )
  expect(photo?.getAttribute('alt')).toBe('')
  expect(screen.getByRole('button', { name: 'Mon compte' }).textContent).toBe(
    'éliseProfil enfant',
  )
})

it('leaves the bottom of the screen to the lesson player', async () => {
  const { container } = await renderLayout(
    '/paths/freecad/modules/discovery/lessons/first-sketch/play',
  )
  expect(screen.getByText('Contenu de la page')).toBeTruthy()
  // Only the sidebar of wide screens remains: no bottom bar on small ones.
  const remaining = container.querySelectorAll(
    'nav[aria-label="Navigation de l’atelier"]',
  )
  expect(remaining).toHaveLength(1)
  expect(remaining[0]!.closest('aside')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Mon compte' })).toBeTruthy()
})

it('keeps the brand name for screen readers in the compact header', async () => {
  await renderLayout('/')
  const header = screen.getByRole('banner')
  expect(within(header).getByText('Prométhée')).toBeTruthy()
})
