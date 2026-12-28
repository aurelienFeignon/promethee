import { render, screen } from '@testing-library/react-native'
import { parse, type XmlAST } from 'react-native-svg'
import { figureRatio, keepDrawing, StepFigure } from './learning/StepFigure'

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 25"><rect width="40" height="25"/></svg>'

interface Node {
  tag: string
  props: XmlAST['props']
  children: (Node | string)[]
}
/** A copy taken before react-native-svg turns the children into elements. */
const copy = ({ tag, props, children }: XmlAST): Node => ({
  tag,
  props: { ...props },
  children: children.map((child) =>
    typeof child === 'string' ? child : copy(child),
  ),
})

/** The tree react-native-svg reads from `xml`, once the app filtered it. */
function drawnTree(xml: string) {
  let kept: Node | undefined
  parse(xml, (root) => {
    const filtered = keepDrawing(root)
    kept = copy(filtered)
    return filtered
  })
  return kept!
}
const tags = (node: Node | string): string[] =>
  typeof node === 'string'
    ? []
    : [node.tag, ...node.children.flatMap((child) => tags(child))]

describe('step figure', () => {
  it('keeps the proportions of the viewBox, square when unreadable', () => {
    expect(figureRatio(svg)).toBe(1.6)
    expect(figureRatio("<svg viewBox='0,0,10,20'/>")).toBe(0.5)
    expect(figureRatio('<svg/>')).toBe(1)
    expect(figureRatio('<svg viewBox="0 0 10 0"/>')).toBe(1)
  })

  it('draws the SVG as one image named by its alternative', async () => {
    const { toJSON } = await render(
      <StepFigure figure={{ svg, alt: 'Rectangle de 40 sur 25 mm.' }} />,
    )
    const image = screen.getByRole('image', {
      name: 'Rectangle de 40 sur 25 mm.',
    })
    expect(image).toBeOnTheScreen()
    expect(image).toHaveStyle({ maxWidth: 560, backgroundColor: '#ffffff' })
    expect(JSON.stringify(toJSON())).toMatch(/RNSVGRect/)
  })

  it('never draws an element out of the list, whatever its parser reads', () => {
    // react-native-svg closes the comment at "<!-->": the image is an
    // element for it (review B2). The publication refuses this file.
    const payload =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g><!--> <image href="https://evil.example/x.png" width="100" height="100" id="--> "/></g><foreignObject><rect/></foreignObject></svg>'
    expect(tags(drawnTree(payload))).toEqual(['svg', 'g'])
  })

  it('reads the escapes of the rewritten SVG as their characters', () => {
    const tree = drawnTree(
      '<svg viewBox="0 0 10 10"><text font-family="A &amp; B">40 &lt; 41 &amp; &quot;x&quot;</text></svg>',
    )
    const text = tree.children[0] as Node
    expect(text.props.fontFamily).toBe('A & B')
    expect(text.children).toEqual(['40 < 41 & "x"'])
  })

  it('draws nothing from a root that is not an svg, nor from broken XML', async () => {
    const { toJSON } = await render(
      <>
        <StepFigure figure={{ svg: '<image href="#a"/>', alt: 'A' }} />
        <StepFigure figure={{ svg: '<svg><g></svg>', alt: 'B' }} />
      </>,
    )
    expect(JSON.stringify(toJSON())).not.toMatch(/RNSVG/)
  })
})
