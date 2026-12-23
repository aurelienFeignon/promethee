// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { PageControls } from './PageControls'
import { renderWithProviders } from '../test/render'

afterEach(cleanup)

it('moves between pages and disables unavailable directions', async () => {
  const onPageChange = vi.fn()
  await renderWithProviders(
    <PageControls page={1} hasMore onPageChange={onPageChange} />,
  )
  expect(screen.getByRole('status').textContent).toBe('Page 1')
  expect(
    screen.getByRole('button', { name: 'Page précédente' }),
  ).toHaveProperty('disabled', true)
  fireEvent.click(screen.getByRole('button', { name: 'Page suivante' }))
  expect(onPageChange).toHaveBeenCalledWith(2)
})

it('goes back from the last page', async () => {
  const onPageChange = vi.fn()
  await renderWithProviders(
    <PageControls page={3} hasMore={false} onPageChange={onPageChange} />,
  )
  expect(screen.getByRole('button', { name: 'Page suivante' })).toHaveProperty(
    'disabled',
    true,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Page précédente' }))
  expect(onPageChange).toHaveBeenCalledWith(2)
})

it('hides the controls when everything fits on one page', async () => {
  const { container } = await renderWithProviders(
    <PageControls page={1} hasMore={false} onPageChange={vi.fn()} />,
  )
  expect(container.textContent).toBe('')
})
