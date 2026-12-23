// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { NativeSelectField } from './NativeSelectField'
import { renderWithProviders } from '../test/render'

afterEach(cleanup)

it('keeps the label above an empty first option instead of covering it', async () => {
  const { container } = await renderWithProviders(
    <NativeSelectField id="assignee" label="Attribuée à" value="">
      <option value="">Sans attribution</option>
      <option value="1">Louve</option>
    </NativeSelectField>,
  )
  const select = screen.getByRole('combobox', { name: 'Attribuée à' })
  expect(select.tagName).toBe('SELECT')
  expect(select).toHaveProperty('value', '')
  expect(
    container
      .querySelector('label[for="assignee"]')
      ?.getAttribute('data-shrink'),
  ).toBe('true')
  // The outline leaves a gap for the raised label.
  expect(container.querySelector('legend')?.textContent).toBe('Attribuée à')
})
