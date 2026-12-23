// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProfilePhotoControls, profilePhotoKey } from './ProfilePhotoControls'
import { learner, mockApi, renderWithProviders } from '../../test/render'
import { apiError, deferred } from '../../test/curriculum-fixtures'

const encoded = btoa('encoded jpeg bytes')
const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() }
const bitmap = { width: 400, height: 300, close: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => bitmap),
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
    `data:image/jpeg;base64,${encoded}`,
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const photo = (type = 'image/png', name = 'moi.png') =>
  new File(['image'], name, { type })
const fileInput = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[type="file"]')!

function renderControls(hasPhoto = false, loading = false) {
  return renderWithProviders(
    <ProfilePhotoControls
      userId={learner.id}
      hasPhoto={hasPhoto}
      loading={loading}
    />,
  )
}

it('crops, encodes and saves a new profile photo', async () => {
  const saved = deferred<void>()
  const api = mockApi({
    'POST /me/photo': async ({ body }) => {
      await saved.promise
      return { body }
    },
  })
  const { container, client } = await renderControls()
  client.setQueryData(profilePhotoKey(learner.id), { image: null })
  const input = fileInput(container)
  expect(input.accept).toBe('image/jpeg,image/png,image/webp')
  const pick = vi.spyOn(input, 'click')

  const add = screen.getByRole('button', {
    name: 'Ajouter une photo de profil',
  })
  await userEvent.click(add)
  expect(pick).toHaveBeenCalled()

  await userEvent.upload(input, photo())
  expect((await screen.findByRole('status')).textContent).toBe(
    'Mise à jour de la photo…',
  )
  expect(add).toHaveProperty('disabled', true)
  saved.resolve()

  expect(
    (await screen.findByText('Photo de profil enregistrée.')).getAttribute(
      'role',
    ),
  ).toBe('status')
  expect(api.calls).toEqual([
    expect.objectContaining({
      method: 'POST',
      path: '/me/photo',
      body: { image: encoded },
    }),
  ])
  // The centre square of a 400 × 300 picture fills the 256 px canvas.
  expect(context.drawImage).toHaveBeenCalledWith(
    bitmap,
    50,
    0,
    300,
    300,
    0,
    0,
    256,
    256,
  )
  expect(context.fillStyle).toBe('#fff')
  expect(bitmap.close).toHaveBeenCalled()
  expect(input.value).toBe('')
  expect(client.getQueryData(profilePhotoKey(learner.id))).toEqual({
    image: encoded,
  })
})

it('removes the current photo without caching an unknown query', async () => {
  const api = mockApi({ 'POST /me/photo': { body: { image: null } } })
  const { client } = await renderControls(true)
  expect(screen.getByRole('button', { name: 'Changer la photo' })).toBeTruthy()

  await userEvent.click(
    screen.getByRole('button', { name: 'Retirer la photo' }),
  )
  expect(
    (await screen.findByText('Photo de profil retirée.')).getAttribute('role'),
  ).toBe('status')
  expect(api.calls[0]?.body).toEqual({ image: null })
  expect(client.getQueryState(profilePhotoKey(learner.id))).toBeUndefined()
})

it('waits for the current photo before allowing a change', async () => {
  await renderControls(false, true)
  expect(
    screen.getByRole('button', { name: 'Ajouter une photo de profil' }),
  ).toHaveProperty('disabled', true)
  expect(screen.queryByRole('button', { name: 'Retirer la photo' })).toBeNull()
})

it('ignores a cancelled file choice', async () => {
  const api = mockApi({})
  const { container } = await renderControls()
  fireEvent.change(fileInput(container), { target: { files: [] } })
  expect(screen.queryByRole('status')).toBeNull()
  expect(api.calls).toHaveLength(0)
})

it.each([
  ['an unsupported format', () => photo('image/gif', 'moi.gif')],
  [
    'a picture over 10 MB',
    () => {
      const file = photo()
      Object.defineProperty(file, 'size', { value: 10 * 1024 * 1024 + 1 })
      return file
    },
  ],
  [
    'a browser without canvas',
    () => {
      vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
      return photo()
    },
  ],
  [
    'a browser that cannot encode JPEG',
    () => {
      vi.mocked(HTMLCanvasElement.prototype.toDataURL).mockReturnValue(
        `data:image/png;base64,${encoded}`,
      )
      return photo()
    },
  ],
  [
    'an encoded photo over the API limit',
    () => {
      vi.mocked(HTMLCanvasElement.prototype.toDataURL).mockReturnValue(
        `data:image/jpeg;base64,${btoa('x'.repeat(128 * 1024 + 1))}`,
      )
      return photo()
    },
  ],
])('rejects %s without calling the API', async (_case, makeFile) => {
  const api = mockApi({})
  const { container } = await renderControls()
  await userEvent.upload(fileInput(container), makeFile(), {
    applyAccept: false,
  })
  expect(
    await screen.findByText(
      'La photo n’a pas pu être mise à jour. Vérifie le format et la taille, puis réessaie.',
    ),
  ).toBeTruthy()
  expect(api.calls).toHaveLength(0)
})

it('reports a photo refused by the API', async () => {
  mockApi({ 'POST /me/photo': apiError('INVALID_REQUEST', 400) })
  const { container } = await renderControls()
  await userEvent.upload(fileInput(container), photo())
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Ajouter une photo de profil' }),
  ).toHaveProperty('disabled', false)
})
