// @vitest-environment jsdom
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createApiClient } from '@promethee/api-client'
import { ArtifactPreviewDialog } from './ArtifactPreviewDialog'
import type { PreviewedArtifact } from './ArtifactPreviewDialog'
import { mockApi, renderWithProviders, sampleStl } from '../../test/render'
import { apiError, deferred, uuid } from '../../test/library-fixtures'
import { FakeRenderer, FakeResizeObserver } from '../../test/fake-webgl'

vi.mock('three', async (original) => {
  const { FakeRenderer } = await import('../../test/fake-webgl')
  return {
    ...(await original<typeof import('three')>()),
    WebGLRenderer: FakeRenderer,
  }
})

beforeEach(() => {
  FakeRenderer.reset()
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const client = createApiClient({ getLanguage: () => 'fr' })
const roue: PreviewedArtifact = { id: uuid(1), filename: 'roue.stl' }
const downloadPath = `/artifacts/${uuid(1)}/download`
const unavailable =
  'L’aperçu 3D n’est pas disponible sur cet appareil. Les dimensions ci-dessus et le téléchargement restent accessibles.'

/** Opens the dialog from a button, as the library and projects do. */
function Opener({ artifact = roue }: { artifact?: PreviewedArtifact | null }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir
      </button>
      <ArtifactPreviewDialog
        artifact={artifact}
        open={open}
        client={client}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

async function openPreview(artifact?: PreviewedArtifact | null) {
  await renderWithProviders(<Opener artifact={artifact} />)
  await userEvent.click(screen.getByRole('button', { name: 'Ouvrir' }))
}

it('does not download anything until the preview is opened', async () => {
  const api = mockApi({})
  await renderWithProviders(<Opener />)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(api.calls).toHaveLength(0)
})

it('downloads the file, then shows its dimensions and the 3D view', async () => {
  const reply = deferred<{ binary: ArrayBuffer }>()
  const api = mockApi({ [`GET ${downloadPath}`]: () => reply.promise })
  await openPreview()

  const dialog = screen.getByRole('dialog', { name: 'Aperçu 3D · roue.stl' })
  expect(within(dialog).getByRole('status').textContent).toBe(
    'Chargement du fichier…',
  )
  reply.resolve({ binary: sampleStl() })

  const dimensions = await within(dialog).findByText(
    'Dimensions : 40 × 25 × 5 mm · 1 triangle',
  )
  const viewer = await within(dialog).findByRole('img', {
    name: 'Vue 3D de roue.stl',
  })
  expect(viewer.getAttribute('aria-describedby')).toBe(dimensions.id)
  expect(viewer.contains(FakeRenderer.instances[0].domElement)).toBe(true)
  expect(
    within(dialog).getByText(/Fais glisser pour tourner autour de la pièce/),
  ).toBeTruthy()
  const download = within(dialog).getByRole('link', {
    name: 'Télécharger roue.stl',
  })
  expect(download.getAttribute('href')).toBe(`/api/v1${downloadPath}`)
  expect(download.hasAttribute('download')).toBe(true)
  const init = api.fetchMock.mock.calls[0][1]
  expect(new Headers(init?.headers).get('Accept')).toBe(
    'application/octet-stream',
  )
})

it('closes with the close button or Escape and returns focus', async () => {
  mockApi({ [`GET ${downloadPath}`]: { binary: sampleStl() } })
  await openPreview()
  const opener = screen.getByRole('button', { name: 'Ouvrir', hidden: true })
  await screen.findByRole('img', { name: 'Vue 3D de roue.stl' })

  await userEvent.click(screen.getByRole('button', { name: 'Fermer' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(opener)
  // The renderer is released with the dialog content.
  expect(FakeRenderer.instances[0].dispose).toHaveBeenCalled()

  await userEvent.click(opener)
  const dialog = await screen.findByRole('dialog')
  // The downloaded file stays cached for the next opening.
  expect(within(dialog).queryByRole('status')).toBeNull()
  expect(await within(dialog).findByRole('img')).toBeTruthy()
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('reports a file that is not a binary STL', async () => {
  mockApi({ [`GET ${downloadPath}`]: { binary: new ArrayBuffer(84) } })
  await openPreview()

  const dialog = screen.getByRole('dialog')
  expect(
    await within(dialog).findByText(
      'Ce fichier ne peut pas être lu comme un STL binaire.',
    ),
  ).toBeTruthy()
  expect(within(dialog).queryByText(/^Dimensions/)).toBeNull()
  expect(within(dialog).queryByRole('img')).toBeNull()
  expect(
    within(dialog).getByRole('link', { name: 'Télécharger roue.stl' }),
  ).toBeTruthy()
})

it('reports a download error and retries it', async () => {
  let attempt = 0
  mockApi({
    [`GET ${downloadPath}`]: () =>
      ++attempt === 1
        ? { status: 403, body: apiError('FORBIDDEN') }
        : { binary: sampleStl() },
  })
  await openPreview()

  const dialog = screen.getByRole('dialog')
  expect(await within(dialog).findByText('Cet accès est refusé.')).toBeTruthy()
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Réessayer' }),
  )
  expect(
    await within(dialog).findByText('Dimensions : 40 × 25 × 5 mm · 1 triangle'),
  ).toBeTruthy()
  expect(within(dialog).queryByText('Cet accès est refusé.')).toBeNull()
})

it('keeps the dimensions and download when WebGL is unavailable', async () => {
  FakeRenderer.unavailable = true
  mockApi({ [`GET ${downloadPath}`]: { binary: sampleStl() } })
  await openPreview()

  const dialog = screen.getByRole('dialog')
  expect(await within(dialog).findByText(unavailable)).toBeTruthy()
  expect(
    within(dialog).getByText('Dimensions : 40 × 25 × 5 mm · 1 triangle'),
  ).toBeTruthy()
  expect(within(dialog).queryByRole('img')).toBeNull()
  expect(
    within(dialog).getByRole('link', { name: 'Télécharger roue.stl' }),
  ).toBeTruthy()
})

it('stays closed without a file to preview', async () => {
  const api = mockApi({})
  await openPreview(null)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(api.calls).toHaveLength(0)
})
