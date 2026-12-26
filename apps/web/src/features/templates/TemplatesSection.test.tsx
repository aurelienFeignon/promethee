// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { TemplatesSection } from './TemplatesSection'

afterEach(cleanup)

it('lists the reviewed templates, each with a link to its form', async () => {
  await renderWithProviders(<TemplatesSection />)
  const section = screen.getByRole('region', { name: 'Gabarits à régler' })
  expect(
    within(section)
      .getAllByRole('heading', { level: 3 })
      .map(({ textContent }) => textContent),
  ).toEqual([
    'Boîte avec couvercle à emboîter',
    'Support de téléphone',
    'Porte-clés à texte',
  ])
  expect(
    within(section)
      .getByRole('link', { name: 'Régler « Support de téléphone »' })
      .getAttribute('href'),
  ).toBe('/library/templates/phone-stand')
})
