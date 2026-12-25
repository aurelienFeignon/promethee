// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { ProjectPage, ProjectsPage } from './Pages'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { project } from '../../test/library-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const emptyDetailRoutes = (id: string) => ({
  [`GET /projects/${id}/tasks`]: { body: { tasks: [], assignees: [] } },
  [`GET /projects/${id}/proposals`]: { body: { proposals: [] } },
  [`GET /projects/${id}/artifacts`]: { body: { entries: [] } },
  'GET /artifacts': { body: { entries: [], hasMore: false } },
  [`GET /projects/${id}/materials`]: { body: { entries: [] } },
  'GET /inventory': { body: { entries: [], hasMore: false } },
})

function ProjectRoutes() {
  return (
    <Routes>
      <Route path="projects" element={<ProjectsPage userId={learner.id} />} />
      <Route
        path="projects/:projectId"
        element={<ProjectPage userId={learner.id} />}
      />
    </Routes>
  )
}

it('announces loading, then lists projects with links to their page', async () => {
  const reply = deferred<{ body: unknown }>()
  const api = mockApi({ 'GET /projects': () => reply.promise })
  await renderWithProviders(<ProjectsPage userId={learner.id} />)

  expect(screen.getByRole('status').textContent).toBe('Chargement des projets…')
  reply.resolve({
    body: { entries: [project(1, { title: 'Fusée' })], hasMore: false },
  })

  const link = await screen.findByRole('link', { name: 'Fusée' })
  expect(link.getAttribute('href')).toBe(`/projects/${project(1).id}`)
  expect(screen.getByText('Créé par Papa')).toBeTruthy()
  expect(screen.queryByText('Aucun projet pour le moment.')).toBeNull()
  expect(api.calls[0].url.searchParams.get('page')).toBe('1')
})

it('shows the empty state when the workshop has no project', async () => {
  mockApi({ 'GET /projects': { body: { entries: [], hasMore: false } } })
  await renderWithProviders(<ProjectsPage userId={learner.id} />)
  expect(await screen.findByText('Aucun projet pour le moment.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Page suivante' })).toBeNull()
})

it('titles the page and leads its heading action to the creation form', async () => {
  mockApi({ 'GET /projects': { body: { entries: [], hasMore: false } } })
  await renderWithProviders(<ProjectsPage userId={learner.id} />)
  const header = screen.getByRole('heading', { level: 1, name: 'Nos projets' })
    .parentElement!.parentElement!
  expect(header.textContent).toContain('Chantiers et créations')
  // The workshop inventory is reached from the projects.
  expect(
    screen
      .getByRole('link', { name: 'Inventaire de l’atelier' })
      .getAttribute('href'),
  ).toBe('/workshop/inventory')
  await userEvent.click(screen.getByRole('button', { name: 'Nouveau projet' }))
  expect(document.activeElement).toBe(screen.getByLabelText(/Nom du projet/))
})

it('reports a list error and retries on demand', async () => {
  let attempt = 0
  mockApi({
    'GET /projects': () =>
      ++attempt === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: { entries: [project(2)], hasMore: false } },
  })
  await renderWithProviders(<ProjectsPage userId={learner.id} />)

  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByRole('link', { name: 'Projet 2' })).toBeTruthy()
  expect(screen.queryByText('La base est indisponible.')).toBeNull()
})

it('requests the next page of projects', async () => {
  const api = mockApi({
    'GET /projects': ({ url }) =>
      url.searchParams.get('page') === '1'
        ? { body: { entries: [project(1)], hasMore: true } }
        : { body: { entries: [project(2)], hasMore: false } },
  })
  await renderWithProviders(<ProjectsPage userId={learner.id} />)

  await screen.findByRole('link', { name: 'Projet 1' })
  await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }))

  expect(await screen.findByRole('link', { name: 'Projet 2' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Projet 1' })).toBeNull()
  expect(screen.getByText('Page 2')).toBeTruthy()
  expect(api.calls.at(-1)?.url.searchParams.get('page')).toBe('2')
})

it('refuses a blank project name without calling the API', async () => {
  const api = mockApi({
    'GET /projects': { body: { entries: [], hasMore: false } },
  })
  await renderWithProviders(<ProjectsPage userId={learner.id} />)
  await screen.findByText('Aucun projet pour le moment.')

  await userEvent.type(
    screen.getByRole('textbox', { name: /Nom du projet/ }),
    '   ',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Créer le projet' }))

  expect(await screen.findByText('Saisis un nom pour ce projet.')).toBeTruthy()
  expect(
    screen
      .getByRole('textbox', { name: /Nom du projet/ })
      .getAttribute('aria-invalid'),
  ).toBe('true')
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(0)
})

it('creates a project, then opens its page', async () => {
  const created = project(7, {
    title: 'Robot',
    description: 'Un bras articulé',
  })
  const reply = deferred<{ status: number; body: unknown }>()
  const api = mockApi({
    'GET /projects': { body: { entries: [], hasMore: false } },
    'POST /projects': () => reply.promise,
    [`GET /projects/${created.id}`]: { body: created },
    ...emptyDetailRoutes(created.id),
  })
  await renderWithProviders(<ProjectRoutes />, { route: '/projects' })
  await screen.findByText('Aucun projet pour le moment.')

  await userEvent.type(
    screen.getByRole('textbox', { name: /Nom du projet/ }),
    'Robot',
  )
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Description' }),
    'Un bras articulé',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Créer le projet' }))

  const pending = await screen.findByRole('button', {
    name: 'Création en cours…',
  })
  expect(pending).toHaveProperty('disabled', true)
  // A second submission (e.g. Enter pressed twice) is ignored.
  fireEvent.submit(pending.closest('form')!)
  await screen.findByRole('button', { name: 'Création en cours…' })
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(1)
  expect(api.calls.find(({ method }) => method === 'POST')?.body).toEqual({
    title: 'Robot',
    description: 'Un bras articulé',
  })
  reply.resolve({ status: 201, body: created })

  expect(await screen.findByRole('heading', { name: 'Robot' })).toBeTruthy()
  expect(screen.getByText('Un bras articulé')).toBeTruthy()
  expect(
    screen.getByRole('link', { name: 'Tous les projets' }).getAttribute('href'),
  ).toBe('/projects')
})

it('reports a creation error and submits again on retry', async () => {
  let attempt = 0
  const api = mockApi({
    'GET /projects': { body: { entries: [], hasMore: false } },
    'POST /projects': () =>
      ++attempt === 1
        ? apiError('INVALID_REQUEST', 400)
        : apiError('INTERNAL_ERROR', 500),
  })
  await renderWithProviders(<ProjectsPage userId={learner.id} />)
  await screen.findByText('Aucun projet pour le moment.')

  await userEvent.type(
    screen.getByRole('textbox', { name: /Nom du projet/ }),
    'Robot',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Créer le projet' }))
  expect(await screen.findByText('La demande est invalide.')).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(2)
})

it('shows a project with its board, materials and files', async () => {
  const shown = project(3, { title: 'Lampe', description: 'Ligne 1\nLigne 2' })
  const api = mockApi({
    [`GET /projects/${shown.id}`]: { body: shown },
    ...emptyDetailRoutes(shown.id),
  })
  await renderWithProviders(<ProjectPage userId={learner.id} />, {
    route: `/projects/${shown.id}`,
    path: '/projects/:projectId',
  })

  expect(screen.getByRole('status').textContent).toBe('Chargement des projets…')
  const heading = await screen.findByRole('heading', {
    name: 'Lampe',
    level: 1,
  })
  expect(heading).toBeTruthy()
  expect(screen.getByText('Créé par Papa')).toBeTruthy()
  expect(screen.getByText(/Ligne 1\s+Ligne 2/)).toBeTruthy()
  expect(await screen.findByRole('region', { name: 'À faire' })).toBeTruthy()
  expect(
    await screen.findByText('Aucun fichier rattaché à ce projet.'),
  ).toBeTruthy()
  // The materials follow the board, before the files.
  const sections = screen
    .getAllByRole('region')
    .map((region) => region.getAttribute('aria-labelledby'))
    .map((id) => document.getElementById(id!)?.textContent)
  expect(
    sections.filter((name) =>
      ['Tâches', 'Matériel', 'Fichiers du projet'].includes(name!),
    ),
  ).toEqual(['Tâches', 'Matériel', 'Fichiers du projet'])
  expect(api.calls.map(({ path }) => path)).toContain(
    `/projects/${shown.id}/tasks`,
  )
})

it('omits the description panel when the project has none', async () => {
  const shown = project(4, { title: 'Cube' })
  mockApi({
    [`GET /projects/${shown.id}`]: { body: shown },
    ...emptyDetailRoutes(shown.id),
  })
  await renderWithProviders(<ProjectPage userId={learner.id} />, {
    route: `/projects/${shown.id}`,
    path: '/projects/:projectId',
  })
  const heading = await screen.findByRole('heading', { name: 'Cube' })
  // The board directly follows the page header.
  expect(heading.closest('header')?.nextElementSibling).toBe(
    screen.getByRole('region', { name: 'Tâches' }),
  )
})

it('reports a missing project and retries', async () => {
  const shown = project(5, { title: 'Retrouvé' })
  let attempt = 0
  mockApi({
    [`GET /projects/${shown.id}`]: () =>
      ++attempt === 1 ? apiError('NOT_FOUND', 404) : { body: shown },
    ...emptyDetailRoutes(shown.id),
  })
  await renderWithProviders(<ProjectPage userId={learner.id} />, {
    route: `/projects/${shown.id}`,
    path: '/projects/:projectId',
  })

  expect(await screen.findByText('La ressource est introuvable.')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Tâches' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByRole('heading', { name: 'Retrouvé' })).toBeTruthy()
})
