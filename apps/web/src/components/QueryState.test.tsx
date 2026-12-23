// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@promethee/api-client'
import { QueryState } from './QueryState'
import { renderWithProviders } from '../test/render'

afterEach(cleanup)

const state = {
  loading: false,
  loadingText: 'Chargement…',
  error: null,
  retry: () => undefined,
  fetching: false,
}

it('announces loading', async () => {
  await renderWithProviders(<QueryState {...state} loading />)
  expect(screen.getByRole('status').textContent).toBe('Chargement…')
})

it('renders nothing once the query has settled without error', async () => {
  const { container } = await renderWithProviders(<QueryState {...state} />)
  expect(container.textContent).toBe('')
})

it('translates API errors with their parameters and retries', async () => {
  const retry = vi.fn()
  await renderWithProviders(
    <QueryState
      {...state}
      error={new ApiError('ATTACHMENT_LIMIT', 409, { limit: 50 })}
      retry={retry}
    />,
  )
  expect(screen.getByRole('alert').textContent).toBe(
    'Ce projet a atteint la limite de 50 fichiers. Retire un fichier avant d’en rattacher un autre.',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(retry).toHaveBeenCalledOnce()
})

it('shows a generic message for unexpected errors and waits while refetching', async () => {
  await renderWithProviders(
    <QueryState {...state} error={new Error('boom')} fetching />,
  )
  expect(screen.getByRole('alert').textContent).toBe('Une erreur est survenue.')
  expect(screen.getByRole('button', { name: 'Réessayer' })).toHaveProperty(
    'disabled',
    true,
  )
})
