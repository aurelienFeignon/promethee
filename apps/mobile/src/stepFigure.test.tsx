import { render, screen } from '@testing-library/react-native'
import { figureRatio, StepFigure } from './learning/StepFigure'

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 25"><rect width="40" height="25"/></svg>'

describe('step figure', () => {
  it('keeps the proportions of the viewBox, square when unreadable', () => {
    expect(figureRatio(svg)).toBe(1.6)
    expect(figureRatio("<svg viewBox='0,0,10,20'/>")).toBe(0.5)
    expect(figureRatio('<svg/>')).toBe(1)
    expect(figureRatio('<svg viewBox="0 0 10 0"/>')).toBe(1)
  })

  it('draws the SVG as one image named by its alternative', async () => {
    await render(
      <StepFigure figure={{ svg, alt: 'Rectangle de 40 sur 25 mm.' }} />,
    )
    const image = screen.getByRole('image', {
      name: 'Rectangle de 40 sur 25 mm.',
    })
    expect(image).toBeOnTheScreen()
    expect(image).toHaveStyle({ maxWidth: 560, backgroundColor: '#ffffff' })
  })
})
