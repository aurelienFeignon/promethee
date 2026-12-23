// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProjectArtifacts } from './ProjectArtifacts'
import { learner, mockApi, renderWithProviders } from '../../test/render'
import {
  apiError,
  artifact,
  deferred,
  projectArtifact,
  uuid,
} from '../../test/library-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const projectId = uuid(200)
const filesPath = `/projects/${projectId}/artifacts`
const library = (...suffixes: number[]) => ({
  body: { entries: suffixes.map((suffix) => artifact(suffix)), hasMore: false },
})

function renderFiles() {
  return renderWithProviders(
    <ProjectArtifacts userId={learner.id} projectId={projectId} />,
  )
}

const picker = () =>
  screen.getByRole('combobox', { name: /Fichier de la bibliothèque/ })

it('announces loading, then invites to fill an empty library', async () => {
  const reply = deferred<{ body: unknown }>()
  mockApi({
    [`GET ${filesPath}`]: () => reply.promise,
    'GET /artifacts': library(),
  })
  await renderFiles()

  expect(
    screen.getAllByRole('status').map(({ textContent }) => textContent),
  ).toContain('Chargement des fichiers du projet…')
  reply.resolve({ body: { entries: [] } })

  expect(
    await screen.findByText('Aucun fichier rattaché à ce projet.'),
  ).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Déposer un fichier dans la bibliothèque' })
      .getAttribute('href'),
  ).toBe('/library')
  expect(screen.queryByRole('combobox')).toBeNull()
})

it('lists attached files and offers only the other recent files', async () => {
  const api = mockApi({
    [`GET ${filesPath}`]: {
      body: { entries: [projectArtifact(1, { filename: 'roue.stl' })] },
    },
    'GET /artifacts': {
      body: {
        entries: [
          artifact(1, { filename: 'roue.stl' }),
          artifact(2, { filename: 'axe.stl', uploadedBy: 'Papa' }),
        ],
        hasMore: false,
      },
    },
  })
  await renderFiles()

  const item = within(await screen.findByRole('listitem'))
  expect(item.getByRole('heading', { name: 'roue.stl', level: 3 })).toBeTruthy()
  expect(item.getByText('2 Kio · 12 triangles')).toBeTruthy()
  expect(item.getByText('Rattaché par Papa')).toBeTruthy()
  expect(
    item
      .getByRole('link', { name: 'Télécharger roue.stl' })
      .getAttribute('href'),
  ).toBe(`/api/v1/artifacts/${uuid(1)}/download`)

  await waitFor(() => expect(picker()).toBeTruthy())
  expect(
    within(picker())
      .getAllByRole('option')
      .map(({ textContent }) => textContent),
  ).toEqual(['Choisir un fichier', 'axe.stl · déposé par Papa'])
  expect(
    screen.getByText(
      'La liste propose les 100 derniers fichiers déposés. Un projet réunit jusqu’à 50 fichiers.',
    ),
  ).toBeTruthy()
  const libraryCall = api.calls.find(({ path }) => path === '/artifacts')
  expect(libraryCall?.url.searchParams.get('page')).toBe('1')
  expect(libraryCall?.url.searchParams.get('size')).toBe('100')
})

it('attaches the chosen file and announces it', async () => {
  let attached = false
  const reply = deferred<{ body: unknown }>()
  const api = mockApi({
    [`GET ${filesPath}`]: () => ({
      body: { entries: attached ? [projectArtifact(2)] : [] },
    }),
    'GET /artifacts': library(2, 3),
    [`PUT ${filesPath}/${uuid(2)}`]: () => reply.promise,
  })
  await renderFiles()
  await waitFor(() => expect(picker()).toBeTruthy())
  const submit = screen.getByRole('button', { name: 'Rattacher le fichier' })
  expect(submit).toHaveProperty('disabled', true)

  await userEvent.selectOptions(picker(), uuid(2))
  await userEvent.click(submit)

  expect(
    await screen.findByRole('button', { name: 'Rattachement…' }),
  ).toHaveProperty('disabled', true)
  expect(picker()).toHaveProperty('disabled', true)
  fireEvent.submit(picker().closest('form')!)
  attached = true
  reply.resolve({ body: projectArtifact(2) })

  expect((await screen.findByRole('status')).textContent).toBe(
    'Fichier rattaché au projet.',
  )
  expect(
    await screen.findByRole('heading', { name: 'piece-2.stl' }),
  ).toBeTruthy()
  await waitFor(() => expect(picker()).toHaveProperty('value', ''))
  expect(
    within(picker())
      .getAllByRole('option')
      .map(({ textContent }) => textContent),
  ).toEqual(['Choisir un fichier', 'piece-3.stl · déposé par Louve'])
  expect(api.calls.filter(({ method }) => method === 'PUT')).toHaveLength(1)
})

it('explains an attachment refusal, retries, and clears it on a new choice', async () => {
  const api = mockApi({
    [`GET ${filesPath}`]: { body: { entries: [] } },
    'GET /artifacts': library(4, 5),
    [`PUT ${filesPath}/${uuid(4)}`]: {
      status: 409,
      body: apiError('ATTACHMENT_LIMIT', { limit: 50 }),
    },
  })
  await renderFiles()
  await waitFor(() => expect(picker()).toBeTruthy())
  await userEvent.selectOptions(picker(), uuid(4))
  await userEvent.click(
    screen.getByRole('button', { name: 'Rattacher le fichier' }),
  )

  const refusal =
    'Ce projet a atteint la limite de 50 fichiers. Retire un fichier avant d’en rattacher un autre.'
  expect(await screen.findByText(refusal)).toBeTruthy()
  // The selection survives the failure so that retry sends it again.
  expect(picker()).toHaveProperty('value', uuid(4))
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await waitFor(() =>
    expect(api.calls.filter(({ method }) => method === 'PUT')).toHaveLength(2),
  )
  expect(await screen.findByText(refusal)).toBeTruthy()

  await userEvent.selectOptions(picker(), uuid(5))
  expect(screen.queryByText(refusal)).toBeNull()
  expect(screen.queryByRole('status')).toBeNull()
})

it('disables attaching once the project holds the maximum of files', async () => {
  mockApi({
    [`GET ${filesPath}`]: {
      body: {
        entries: Array.from({ length: 50 }, (_, index) =>
          projectArtifact(index + 1),
        ),
      },
    },
    'GET /artifacts': library(60),
  })
  await renderFiles()

  expect(await screen.findAllByRole('listitem')).toHaveLength(50)
  await waitFor(() => expect(picker()).toHaveProperty('disabled', true))
  expect(
    screen.getByText(
      'Ce projet réunit déjà 50 fichiers. Retire un fichier pour en rattacher un autre.',
    ),
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Rattacher le fichier' }),
  ).toHaveProperty('disabled', true)
})

it('detaches a file, focuses the files heading and announces it', async () => {
  let detached = false
  const reply = deferred<{ status: number }>()
  const api = mockApi({
    [`GET ${filesPath}`]: () => ({
      body: { entries: detached ? [] : [projectArtifact(6)] },
    }),
    'GET /artifacts': library(6),
    [`DELETE ${filesPath}/${uuid(6)}`]: () => reply.promise,
  })
  await renderFiles()

  const detach = await screen.findByRole('button', {
    name: 'Retirer piece-6.stl du projet',
  })
  await userEvent.click(detach)
  await waitFor(() => expect(detach).toHaveProperty('disabled', true))
  detached = true
  reply.resolve({ status: 204 })

  expect((await screen.findByRole('status')).textContent).toBe(
    'Fichier retiré du projet. Il reste disponible dans la bibliothèque.',
  )
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Fichiers du projet' }),
  )
  expect(
    await screen.findByText('Aucun fichier rattaché à ce projet.'),
  ).toBeTruthy()
  expect(api.calls.filter(({ method }) => method === 'DELETE')).toHaveLength(1)
})

it('reports a detach error and retries the same file', async () => {
  let attempt = 0
  const api = mockApi({
    [`GET ${filesPath}`]: () => ({
      body: { entries: attempt > 1 ? [] : [projectArtifact(7)] },
    }),
    'GET /artifacts': library(7),
    [`DELETE ${filesPath}/${uuid(7)}`]: () =>
      ++attempt === 1
        ? { status: 503, body: apiError('DATABASE_UNAVAILABLE') }
        : { status: 204 },
  })
  await renderFiles()
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Retirer piece-7.stl du projet',
    }),
  )

  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  expect(screen.queryByRole('status')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

  expect(await screen.findByRole('status')).toBeTruthy()
  expect(
    api.calls
      .filter(({ method }) => method === 'DELETE')
      .map(({ path }) => path),
  ).toEqual([`${filesPath}/${uuid(7)}`, `${filesPath}/${uuid(7)}`])
})

it('reports list errors for project files and the library, with retries', async () => {
  let filesAttempt = 0
  let libraryAttempt = 0
  mockApi({
    [`GET ${filesPath}`]: () =>
      ++filesAttempt === 1
        ? { status: 404, body: apiError('NOT_FOUND') }
        : { body: { entries: [] } },
    'GET /artifacts': () =>
      ++libraryAttempt === 1
        ? { status: 503, body: apiError('DATABASE_UNAVAILABLE') }
        : library(8),
  })
  await renderFiles()

  expect(await screen.findByText('La ressource est introuvable.')).toBeTruthy()
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  const [filesRetry, libraryRetry] = screen.getAllByRole('button', {
    name: 'Réessayer',
  })
  await userEvent.click(filesRetry)
  expect(
    await screen.findByText('Aucun fichier rattaché à ce projet.'),
  ).toBeTruthy()
  await userEvent.click(libraryRetry)
  await waitFor(() => expect(picker()).toBeTruthy())
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
})

it('opens the preview of an attached file and closes it', async () => {
  const api = mockApi({
    [`GET ${filesPath}`]: { body: { entries: [projectArtifact(9)] } },
    'GET /artifacts': library(9),
    [`GET /artifacts/${uuid(9)}/download`]: { binary: new ArrayBuffer(10) },
  })
  await renderFiles()
  await userEvent.click(
    await screen.findByRole('button', { name: 'Aperçu 3D de piece-9.stl' }),
  )

  const dialog = await screen.findByRole('dialog', {
    name: 'Aperçu 3D · piece-9.stl',
  })
  expect(
    await within(dialog).findByText(
      'Ce fichier ne peut pas être lu comme un STL binaire.',
    ),
  ).toBeTruthy()
  expect(
    api.calls.some(({ path }) => path === `/artifacts/${uuid(9)}/download`),
  ).toBe(true)
  await userEvent.click(within(dialog).getByRole('button', { name: 'Fermer' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})
