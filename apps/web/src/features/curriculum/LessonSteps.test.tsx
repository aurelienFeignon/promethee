// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LessonStepContent } from './LessonSteps'
import { renderWithProviders } from '../../test/render'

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
        }}
      />,
    )

    const list = screen.getByText(/Avant tout clic/)
    expect(list.textContent).toBe(
      'Avant tout clic : porte fermée.\n- OrcaSlicer : décoche.\n- ElegooSlicer : décoche.',
    )
    expect(getComputedStyle(list).whiteSpace).toBe('pre-line')
    expect(screen.getByText('Si l’envoi échoue, utilise la clé.')).toBeTruthy()
  })
})
