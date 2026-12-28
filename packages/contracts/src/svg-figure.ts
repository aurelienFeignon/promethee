import { SaxesParser } from 'saxes'
import { figureMaxBytes } from './curriculum.js'

/**
 * Checks the SVG of a lesson figure before its publication. The figure is a
 * drawing of lines, shapes and short labels: it never runs a script, loads
 * a resource or reaches another document. Anything not listed here is
 * refused, so a new need adds an element or an attribute on purpose.
 *
 * Imported by the publication only (`@promethee/contracts/svg-figure`): the
 * clients receive figures already checked.
 */

const svgNamespace = 'http://www.w3.org/2000/svg'
const xlinkNamespace = 'http://www.w3.org/1999/xlink'

/** Drawing elements; `style`, `script`, `image`, `a`… are not among them. */
const elements = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'title',
  'desc',
  'defs',
  'marker',
  'use',
  'linearGradient',
  'stop',
])

/** Geometry and presentation attributes, valid on any element above. */
const attributes = new Set([
  'xmlns',
  'xmlns:xlink',
  'viewBox',
  'preserveAspectRatio',
  'version',
  'id',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'd',
  'points',
  'pathLength',
  'transform',
  'dx',
  'dy',
  'rotate',
  'textLength',
  'lengthAdjust',
  'text-anchor',
  'dominant-baseline',
  'alignment-baseline',
  'baseline-shift',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'letter-spacing',
  'fill',
  'fill-opacity',
  'fill-rule',
  'clip-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-miterlimit',
  'opacity',
  'paint-order',
  'vector-effect',
  'visibility',
  'marker-start',
  'marker-mid',
  'marker-end',
  'markerWidth',
  'markerHeight',
  'markerUnits',
  'refX',
  'refY',
  'orient',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientUnits',
  'gradientTransform',
  'spreadMethod',
  'href',
  'xlink:href',
  'style',
  'xml:lang',
  'xml:space',
])

const references = new Set(['href', 'xlink:href'])
const internalReference = /^#[A-Za-z_][\w.-]*$/
const number = String.raw`[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?`
const viewBox = new RegExp(
  String.raw`^\s*(${number})[\s,]+(${number})[\s,]+(${number})[\s,]+(${number})\s*$`,
)

/** The reason the SVG is refused, null when it may be published. */
export function svgFigureProblem(svg: string): string | null {
  const size = new TextEncoder().encode(svg).length
  if (size > figureMaxBytes)
    return `The figure weighs ${size} bytes, more than ${figureMaxBytes}`
  const parser = new SaxesParser({ xmlns: false, position: false })
  let problem: string | null = null
  let depth = 0
  const refuse = (reason: string) => {
    problem ??= reason
  }
  parser.on('doctype', () => refuse('A DOCTYPE is not allowed'))
  parser.on('processinginstruction', ({ target }) =>
    refuse(`The processing instruction "${target}" is not allowed`),
  )
  parser.on('opentag', ({ name, attributes: values }) => {
    depth += 1
    if (!elements.has(name)) return refuse(`The element <${name}> is refused`)
    if (depth === 1) {
      if (name !== 'svg') return refuse('The root element must be <svg>')
      if (values.xmlns !== svgNamespace)
        return refuse(`The root <svg> must declare xmlns="${svgNamespace}"`)
      const box = viewBox.exec(values.viewBox ?? '')
      if (!box || Number(box[3]) <= 0 || Number(box[4]) <= 0)
        return refuse('The root <svg> needs a viewBox of a positive size')
    }
    for (const [attribute, value] of Object.entries(values)) {
      if (/^on/i.test(attribute))
        return refuse(`The event attribute "${attribute}" is refused`)
      if (!attributes.has(attribute))
        return refuse(`The attribute "${attribute}" is refused on <${name}>`)
      if (attribute === 'xmlns:xlink' && value !== xlinkNamespace)
        return refuse(`"xmlns:xlink" must be "${xlinkNamespace}"`)
      if (references.has(attribute) && !internalReference.test(value))
        return refuse(`"${attribute}" must point inside the figure (#id)`)
      if (/@import/i.test(value))
        return refuse(`"${attribute}" may not import a style sheet`)
      if (attribute === 'style' && value.includes('\\'))
        return refuse('"style" may not hold a CSS escape')
      for (const [, target = ''] of value.matchAll(/url\(\s*['"]?([^)'"]*)/gi))
        if (!internalReference.test(target.trim()))
          return refuse(`"${attribute}" must use url(#id) only`)
    }
  })
  parser.on('closetag', () => {
    depth -= 1
  })
  try {
    parser.write(svg).close()
  } catch (error) {
    // Malformed XML, or an entity XML does not predefine: a refusal met
    // before it, such as a DOCTYPE, explains it better.
    return (
      problem ??
      `The figure is not well-formed XML: ${(error as Error).message}`
    )
  }
  return problem
}
