// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import { createApiClient } from '@promethee/api-client'
import { ArtifactPreviewDialog } from './ArtifactPreviewDialog'
import { mockApi, renderWithProviders, sampleStl } from '../../test/render'
import { uuid } from '../../test/library-fixtures'

// The three.js chunk cannot be downloaded, for instance after going offline.
vi.mock('./StlViewer', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('falls back to the dimensions and download when the viewer fails', async () => {
  // React reports the error caught by the boundary.
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  mockApi({ [`GET /artifacts/${uuid(1)}/download`]: { binary: sampleStl() } })
  await renderWithProviders(
    <ArtifactPreviewDialog
      artifact={{ id: uuid(1), filename: 'roue.stl' }}
      open
      client={createApiClient({ getLanguage: () => 'fr' })}
      onClose={() => undefined}
    />,
  )

  const dialog = screen.getByRole('dialog', { name: 'Aperçu 3D · roue.stl' })
  expect(
    await within(dialog).findByText(
      'L’aperçu 3D n’est pas disponible sur cet appareil. Les dimensions ci-dessus et le téléchargement restent accessibles.',
    ),
  ).toBeTruthy()
  expect(
    within(dialog).getByText('Dimensions : 40 × 25 × 5 mm · 1 triangle'),
  ).toBeTruthy()
  expect(within(dialog).queryByRole('img')).toBeNull()
  expect(
    within(dialog).getByRole('link', { name: 'Télécharger roue.stl' }),
  ).toBeTruthy()
})
