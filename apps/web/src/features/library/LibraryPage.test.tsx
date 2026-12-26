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
import { LibraryPage } from './LibraryPage'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { artifact, uuid } from '../../test/library-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const fileInput = () => screen.getByLabelText(/Fichier STL/) as HTMLInputElement
const uploadButton = () => screen.getByRole('button', { name: 'Déposer' })
// The form is submitted directly once the button is known to be enabled.
function submitUpload() {
  const button = uploadButton()
  expect(button).toHaveProperty('disabled', false)
  fireEvent.submit(button.closest('form')!)
}
const stlFile = (name = 'support.stl', size = 134) =>
  new File([new Uint8Array(size)], name, { type: 'model/stl' })

it('announces loading, then lists files with their metadata', async () => {
  const reply = deferred<{ body: unknown }>()
  const api = mockApi({ 'GET /artifacts': () => reply.promise })
  await renderWithProviders(<LibraryPage userId={learner.id} />)

  expect(screen.getByRole('status').textContent).toBe(
    'Chargement de la bibliothèque…',
  )
  reply.resolve({
    body: {
      entries: [
        artifact(1, { filename: 'engrenage.stl', size: 3000, triangles: 1 }),
      ],
      hasMore: false,
    },
  })

  expect(
    await screen.findByRole('heading', { name: 'engrenage.stl', level: 2 }),
  ).toBeTruthy()
  expect(screen.getByText('3 Kio · 1 triangle')).toBeTruthy()
  expect(screen.getByText('Déposé par Louve')).toBeTruthy()
  const download = screen.getByRole('link', {
    name: 'Télécharger engrenage.stl',
  })
  expect(download.getAttribute('href')).toBe(
    `/api/v1/artifacts/${uuid(1)}/download`,
  )
  expect(download.hasAttribute('download')).toBe(true)
  // The print slip of the file (T8): a page, never a start.
  expect(
    screen
      .getByRole('link', { name: 'Préparer l’impression de engrenage.stl' })
      .getAttribute('href'),
  ).toBe(`/library/${uuid(1)}/print`)
  expect(api.calls[0].url.searchParams.get('page')).toBe('1')
  expect(api.calls[0].url.searchParams.has('size')).toBe(false)
})

it('shows the empty state and reports list errors with a retry', async () => {
  let attempt = 0
  mockApi({
    'GET /artifacts': () =>
      ++attempt === 1
        ? { status: 500, body: 'not json' }
        : { body: { entries: [], hasMore: false } },
  })
  await renderWithProviders(<LibraryPage userId={learner.id} />)

  expect(
    await screen.findByText('La réponse de l’API est inattendue.'),
  ).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByText('Aucun fichier STL dans l’atelier.'),
  ).toBeTruthy()
})

it('pages through the library', async () => {
  const api = mockApi({
    'GET /artifacts': ({ url }) =>
      url.searchParams.get('page') === '1'
        ? { body: { entries: [artifact(1)], hasMore: true } }
        : { body: { entries: [artifact(2)], hasMore: false } },
  })
  await renderWithProviders(<LibraryPage userId={learner.id} />)
  await screen.findByRole('heading', { name: 'piece-1.stl' })

  await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }))
  expect(
    await screen.findByRole('heading', { name: 'piece-2.stl' }),
  ).toBeTruthy()
  expect(screen.getByText('Page 2')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Page précédente' }))
  expect(
    await screen.findByRole('heading', { name: 'piece-1.stl' }),
  ).toBeTruthy()
  expect(api.calls.map(({ url }) => url.searchParams.get('page'))).toEqual([
    '1',
    '2',
    '1',
  ])
})

it('uploads the chosen STL, then returns to the first page', async () => {
  let uploaded = false
  const reply = deferred<{ status: number; body: unknown }>()
  const api = mockApi({
    'GET /artifacts': ({ url }) =>
      url.searchParams.get('page') === '2'
        ? { body: { entries: [artifact(2)], hasMore: false } }
        : {
            body: {
              entries: uploaded
                ? [artifact(9, { filename: 'support.stl' }), artifact(1)]
                : [artifact(1)],
              hasMore: true,
            },
          },
    'POST /artifacts': () => reply.promise,
  })
  await renderWithProviders(<LibraryPage userId={learner.id} />)
  await screen.findByRole('heading', { name: 'piece-1.stl' })
  await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }))
  await screen.findByRole('heading', { name: 'piece-2.stl' })
  expect(uploadButton()).toHaveProperty('disabled', true)
  expect(fileInput().getAttribute('accept')).toBe('.stl')

  // The translated button opens the hidden browser control.
  const choose = screen.getByRole('button', { name: 'Choisir un fichier' })
  const describedBy = (choose.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
  expect(describedBy).toEqual([
    'Aucun fichier choisi',
    expect.stringContaining('STL binaire de 5 Mio maximum'),
  ])
  const openPicker = vi.spyOn(fileInput(), 'click')
  await userEvent.click(choose)
  expect(openPicker).toHaveBeenCalledTimes(1)

  const file = stlFile('support.stl')
  await userEvent.upload(fileInput(), file)
  expect(screen.getByText('support.stl')).toBeTruthy()
  expect(screen.queryByText('Aucun fichier choisi')).toBeNull()
  submitUpload()

  expect(
    await screen.findByRole('button', { name: 'Dépôt en cours…' }),
  ).toHaveProperty('disabled', true)
  expect(fileInput()).toHaveProperty('disabled', true)
  fireEvent.submit(fileInput().closest('form')!)
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(1)
  const post = api.calls.find(({ method }) => method === 'POST')
  expect(post?.body).toBe(file)
  const init = api.fetchMock.mock.calls.find(
    ([, options]) => options?.method === 'POST',
  )?.[1]
  const headers = new Headers(init?.headers)
  expect(headers.get('X-Artifact-Name')).toBe('support.stl')
  expect(headers.get('Content-Type')).toBe('application/octet-stream')
  uploaded = true
  reply.resolve({
    status: 201,
    body: artifact(9, { filename: 'support.stl' }),
  })

  expect(
    await screen.findByRole('heading', { name: 'support.stl' }),
  ).toBeTruthy()
  expect(screen.getByText('Page 1')).toBeTruthy()
  expect(fileInput().value).toBe('')
  expect(screen.getByText('Aucun fichier choisi')).toBeTruthy()
  expect(uploadButton()).toHaveProperty('disabled', true)
})

it('rejects oversized and misnamed files before contacting the API', async () => {
  const api = mockApi({
    'GET /artifacts': { body: { entries: [], hasMore: false } },
  })
  const user = userEvent.setup({ applyAccept: false })
  await renderWithProviders(<LibraryPage userId={learner.id} />)
  await screen.findByText('Aucun fichier STL dans l’atelier.')

  await user.upload(fileInput(), stlFile('enorme.stl', 5 * 1024 * 1024 + 1))
  submitUpload()
  expect(
    await screen.findByText('Le fichier dépasse la limite de 5 Mio.'),
  ).toBeTruthy()

  // Choosing another file clears the previous error.
  await user.upload(fileInput(), stlFile('notes.txt'))
  expect(
    screen.queryByText('Le fichier dépasse la limite de 5 Mio.'),
  ).toBeNull()
  submitUpload()
  expect(
    await screen.findByText('Choisis un fichier STL binaire valide.'),
  ).toBeTruthy()

  // Cancelling the selection clears the error and the pending choice.
  await user.upload(fileInput(), [])
  expect(
    screen.queryByText('Choisis un fichier STL binaire valide.'),
  ).toBeNull()
  expect(uploadButton()).toHaveProperty('disabled', true)
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(0)
})

it('reports a server refusal and retries the same file', async () => {
  let attempt = 0
  const api = mockApi({
    'GET /artifacts': { body: { entries: [], hasMore: false } },
    'POST /artifacts': () =>
      ++attempt === 1
        ? apiError('INVALID_ARTIFACT', 400)
        : { status: 201, body: artifact(3, { filename: 'cale.stl' }) },
  })
  await renderWithProviders(<LibraryPage userId={learner.id} />)
  await screen.findByText('Aucun fichier STL dans l’atelier.')

  const file = stlFile('cale.stl')
  await userEvent.upload(fileInput(), file)
  submitUpload()
  expect(
    await screen.findByText('Choisis un fichier STL binaire valide.'),
  ).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await waitFor(() =>
    expect(
      screen.queryByText('Choisis un fichier STL binaire valide.'),
    ).toBeNull(),
  )
  const posts = api.calls.filter(({ method }) => method === 'POST')
  expect(posts.map(({ body }) => body)).toEqual([file, file])
  expect(fileInput().value).toBe('')
})

it('opens a preview that reports a download error and retries it', async () => {
  let attempt = 0
  mockApi({
    'GET /artifacts': { body: { entries: [artifact(4)], hasMore: false } },
    [`GET /artifacts/${uuid(4)}/download`]: () =>
      ++attempt === 1
        ? apiError('NOT_FOUND', 404)
        : { binary: new ArrayBuffer(3) },
  })
  await renderWithProviders(<LibraryPage userId={learner.id} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Aperçu 3D de piece-4.stl' }),
  )

  const dialog = await screen.findByRole('dialog', {
    name: 'Aperçu 3D · piece-4.stl',
  })
  expect(
    await within(dialog).findByText('La ressource est introuvable.'),
  ).toBeTruthy()
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Réessayer' }),
  )
  expect(
    await within(dialog).findByText(
      'Ce fichier ne peut pas être lu comme un STL binaire.',
    ),
  ).toBeTruthy()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Fermer' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})
