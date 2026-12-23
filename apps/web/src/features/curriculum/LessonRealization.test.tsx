// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LessonRealization } from './LessonRealization'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { lessonApi } from '../../test/curriculum-fixtures'
import { artifact, projectArtifact } from '../../test/library-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const props = {
  userId: learner.id,
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
}
const plate = artifact(1, { filename: 'plaque.stl' })
const bracket = artifact(2, { filename: 'equerre.stl' })
const attached = projectArtifact(1, { filename: 'plaque.stl' })

it('attaches one of my files to the lesson', async () => {
  const saved = deferred<void>()
  const api = mockApi({
    [`GET ${lessonApi}/realization`]: { body: { realization: null } },
    'GET /artifacts': { body: { entries: [plate, bracket], hasMore: false } },
    [`PUT ${lessonApi}/realization`]: async () => {
      await saved.promise
      return { body: { realization: attached } }
    },
  })
  const { client } = await renderWithProviders(<LessonRealization {...props} />)
  client.setQueryData(['learning-history', learner.id, 1, 'fr'], {
    entries: [],
    hasMore: false,
  })
  expect(screen.getByRole('status').textContent).toBe(
    'Chargement de ta réalisation…',
  )
  expect(
    await screen.findByText('Aucune réalisation rattachée à cette leçon.'),
  ).toBeTruthy()
  const listed = api.calls.find(({ path }) => path === '/artifacts')!
  expect(Object.fromEntries(listed.url.searchParams)).toEqual({
    page: '1',
    size: '100',
    mine: 'true',
  })

  await userEvent.selectOptions(
    await screen.findByRole('combobox', { name: 'Mon fichier STL' }),
    'plaque.stl',
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Rattacher ma réalisation' }),
  )
  expect(
    screen.getByRole('button', { name: 'Enregistrement…' }),
  ).toHaveProperty('disabled', true)
  saved.resolve()

  expect((await screen.findByRole('status')).textContent).toBe(
    'Réalisation enregistrée.',
  )
  expect(api.calls.at(-1)).toMatchObject({
    method: 'PUT',
    body: { artifactId: plate.id },
  })
  expect(
    screen.getByRole('heading', { level: 3, name: 'plaque.stl' }),
  ).toBeTruthy()
  // The attached file leaves the list and the action becomes a replacement.
  const select = screen.getByRole('combobox', { name: 'Mon fichier STL' })
  expect(
    within(select)
      .getAllByRole('option')
      .map(({ textContent }) => textContent),
  ).toEqual(['Choisir un fichier', 'equerre.stl'])
  expect(
    screen.getByRole('button', { name: 'Remplacer ma réalisation' }),
  ).toBeTruthy()
  expect(
    client.getQueryState(['learning-history', learner.id, 1, 'fr'])
      ?.isInvalidated,
  ).toBe(true)
})

it('points to the library when I have not uploaded anything', async () => {
  mockApi({
    [`GET ${lessonApi}/realization`]: { body: { realization: null } },
    'GET /artifacts': { body: { entries: [], hasMore: false } },
  })
  await renderWithProviders(<LessonRealization {...props} />)
  expect(
    await screen.findByText(/Tu n’as encore déposé aucun fichier STL\./),
  ).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Déposer un fichier dans la bibliothèque' })
      .getAttribute('href'),
  ).toBe('/library')
  expect(screen.queryByRole('combobox')).toBeNull()
})

it('removes the realization and moves focus back to the panel title', async () => {
  const api = mockApi({
    [`GET ${lessonApi}/realization`]: { body: { realization: attached } },
    'GET /artifacts': { body: { entries: [plate], hasMore: false } },
    [`DELETE ${lessonApi}/realization`]: { status: 204 },
  })
  await renderWithProviders(<LessonRealization {...props} />)
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Retirer plaque.stl de la leçon',
    }),
  )
  expect((await screen.findByRole('status')).textContent).toBe(
    'Réalisation retirée. Le fichier reste dans la bibliothèque.',
  )
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { level: 2, name: 'Ma réalisation' }),
  )
  expect(
    screen.getByText('Aucune réalisation rattachée à cette leçon.'),
  ).toBeTruthy()
  expect(api.calls.at(-1)?.method).toBe('DELETE')
  expect(
    screen.getByRole('button', { name: 'Rattacher ma réalisation' }),
  ).toBeTruthy()
})

it('retries a failed removal', async () => {
  let attempts = 0
  mockApi({
    [`GET ${lessonApi}/realization`]: { body: { realization: attached } },
    'GET /artifacts': { body: { entries: [], hasMore: false } },
    [`DELETE ${lessonApi}/realization`]: () =>
      ++attempts === 1 ? apiError('INTERNAL_ERROR') : { status: 204 },
  })
  await renderWithProviders(<LessonRealization {...props} />)
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Retirer plaque.stl de la leçon',
    }),
  )
  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByText(
      'Réalisation retirée. Le fichier reste dans la bibliothèque.',
    ),
  ).toBeTruthy()
  expect(attempts).toBe(2)
})

it('opens and closes the 3D preview of the realization', async () => {
  const api = mockApi({
    [`GET ${lessonApi}/realization`]: { body: { realization: attached } },
    'GET /artifacts': { body: { entries: [], hasMore: false } },
    [`GET /artifacts/${plate.id}/download`]: apiError('NOT_FOUND', 404),
  })
  await renderWithProviders(<LessonRealization {...props} />)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Aperçu 3D de plaque.stl' }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Aperçu 3D · plaque.stl',
  })
  expect(
    await within(dialog).findByText('La ressource est introuvable.'),
  ).toBeTruthy()
  expect(api.calls.at(-1)?.path).toBe(`/artifacts/${plate.id}/download`)
  await userEvent.click(within(dialog).getByRole('button', { name: 'Fermer' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('reloads the realization after a failure', async () => {
  let attempts = 0
  mockApi({
    [`GET ${lessonApi}/realization`]: () =>
      ++attempts === 1
        ? apiError('NETWORK_ERROR', 503)
        : { body: { realization: null } },
    'GET /artifacts': { body: { entries: [], hasMore: false } },
  })
  await renderWithProviders(<LessonRealization {...props} />)
  expect(await screen.findByText('Impossible de joindre l’API.')).toBeTruthy()
  expect(screen.queryByRole('combobox')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByText('Aucune réalisation rattachée à cette leçon.'),
  ).toBeTruthy()
})
