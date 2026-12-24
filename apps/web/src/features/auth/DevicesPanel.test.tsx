// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DevicesPanel } from './DevicesPanel'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const phone = {
  id: '5b0f7c1e-8a52-4a3b-9b4e-0c6f0d1a0001',
  name: 'Pixel de Louve',
  createdAt: '2026-12-20T09:00:00.000Z',
  lastUsedAt: '2026-12-24T18:30:00.000Z',
  current: false,
}
const tablet = {
  ...phone,
  id: '5b0f7c1e-8a52-4a3b-9b4e-0c6f0d1a0002',
  name: 'Tablette atelier',
}

it('lists the connected devices and revokes one', async () => {
  let listed = [phone, tablet]
  const revoked = deferred<void>()
  const api = mockApi({
    'GET /auth/devices': () => ({ body: listed }),
    [`DELETE /auth/devices/${phone.id}`]: async () => {
      await revoked.promise
      listed = [tablet]
      return { status: 204 }
    },
  })
  await renderWithProviders(<DevicesPanel userId={learner.id} />)
  const section = screen.getByRole('region', { name: 'Appareils connectés' })
  expect(within(section).getByRole('status').textContent).toBe(
    'Chargement des appareils…',
  )
  const items = await within(section).findAllByRole('listitem')
  expect(items.map((item) => item.textContent)).toEqual([
    expect.stringContaining('Pixel de Louve'),
    expect.stringContaining('Tablette atelier'),
  ])
  expect(items[0]!.textContent).toContain('Ajouté le 20 déc. 2026')
  expect(items[0]!.textContent).toContain('utilisé le 24 déc. 2026')

  const revoke = screen.getByRole('button', {
    name: 'Révoquer l’appareil Pixel de Louve',
  })
  await userEvent.click(revoke)
  expect(
    screen
      .getAllByRole('button', { name: /^Révoquer l’appareil/ })
      .every((button) => button.hasAttribute('disabled')),
  ).toBe(true)
  revoked.resolve()
  expect((await screen.findByRole('status')).textContent).toBe(
    'L’appareil Pixel de Louve est révoqué.',
  )
  await vi.waitFor(() =>
    expect(within(section).getAllByRole('listitem')).toHaveLength(1),
  )
  expect(api.calls.map(({ method, path }) => `${method} ${path}`)).toEqual([
    'GET /auth/devices',
    `DELETE /auth/devices/${phone.id}`,
    'GET /auth/devices',
  ])
})

it('marks the current device and shows the empty state in English', async () => {
  mockApi({ 'GET /auth/devices': { body: [{ ...phone, current: true }] } })
  await renderWithProviders(<DevicesPanel userId={learner.id} />, {
    language: 'en',
  })
  expect(await screen.findByText('This device')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Revoke the device Pixel de Louve' }),
  ).toBeTruthy()
  cleanup()
  mockApi({ 'GET /auth/devices': { body: [] } })
  await renderWithProviders(<DevicesPanel userId={learner.id} />, {
    language: 'en',
  })
  expect(await screen.findByText('No mobile device is connected.')).toBeTruthy()
})

it('reports list and revocation errors', async () => {
  let fail = true
  mockApi({
    'GET /auth/devices': () =>
      fail ? apiError('DATABASE_UNAVAILABLE', 503) : { body: [phone] },
    [`DELETE /auth/devices/${phone.id}`]: apiError('NOT_FOUND', 404),
  })
  await renderWithProviders(<DevicesPanel userId={learner.id} />)
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  fail = false
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Révoquer l’appareil Pixel de Louve',
    }),
  )
  expect(await screen.findByText('La ressource est introuvable.')).toBeTruthy()
})
