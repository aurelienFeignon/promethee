// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LessonStepContent } from './LessonSteps'
import { renderWithProviders } from '../../test/render'
import { figureSvg } from '../../test/curriculum-fixtures'

describe('LessonStepContent', () => {
  it('keeps the line breaks of a list inside a paragraph', async () => {
    await renderWithProviders(
      <LessonStepContent
        number={1}
        locale="fr"
        step={{
          title: 'Envoyer',
          instruction:
            'Avant tout clic : porte fermée.\n- OrcaSlicer : décoche.\n- ElegooSlicer : décoche.\n\nSi l’envoi échoue, utilise la clé.',
          figure: null,
        }}
      />,
    )

    const list = screen.getByText(/Avant tout clic/)
    expect(list.textContent).toBe(
      'Avant tout clic : porte fermée.\n- OrcaSlicer : décoche.\n- ElegooSlicer : décoche.',
    )
    expect(getComputedStyle(list).whiteSpace).toBe('pre-line')
    expect(screen.getByText('Si l’envoi échoue, utilise la clé.')).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the figure as an image, then enlarges it in a dialog', async () => {
    const alt = 'Rectangle de 40 sur 25 mm posé sur l’origine.'
    await renderWithProviders(
      <LessonStepContent
        number={2}
        locale="fr"
        step={{
          title: 'Tracer le rectangle',
          instruction: 'Dessine un rectangle.',
          figure: { svg: figureSvg, alt },
        }}
      />,
    )

    // A data URI in <img>: the SVG never joins the document, so it cannot
    // run a script.
    const image = screen.getByRole('img', { name: alt })
    expect(image.tagName).toBe('IMG')
    expect(image.getAttribute('src')).toBe(
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(figureSvg)}`,
    )
    expect(image.closest('figure')).toBeTruthy()
    expect(document.querySelector('svg rect')).toBeNull()

    const zoom = screen.getByRole('button', {
      name: 'Agrandir le schéma · Tracer le rectangle',
    })
    await userEvent.click(zoom)
    const dialog = screen.getByRole('dialog', { name: 'Tracer le rectangle' })
    expect(dialog.querySelector('img')?.getAttribute('alt')).toBe(alt)
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(zoom)

    // Escape closes it as well.
    await userEvent.click(zoom)
    expect(screen.getByRole('dialog')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
