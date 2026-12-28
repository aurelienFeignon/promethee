import { SaxesParser } from 'saxes'
import { figureMaxBytes } from './curriculum.js'

/**
 * Checks the SVG of a lesson figure before its publication, then writes it
 * again from the parsed tree. The figure is a drawing of lines, shapes and
 * short labels: it never runs a script, loads a resource or reaches another
 * document. Anything not listed here is refused, so a new need adds an
 * element or an attribute on purpose.
 *
 * Only the rewritten form is stored: the elements and attributes of the
 * lists, values escaped, text inside text elements only, and no comment,
 * CDATA or declaration. A client whose parser reads XML its own way, such
 * as react-native-svg, never sees a construct the two parsers could read
 * differently (`<!-->`, for one).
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

/** The elements whose text is drawn; elsewhere only blanks are allowed. */
const textElements = new Set(['text', 'tspan', 'title', 'desc'])
const namespaces = new Set(['xmlns', 'xmlns:xlink'])
const references = new Set(['href', 'xlink:href'])
/** Copies of `<use>`: each one may redraw a whole group. */
export const figureMaxUses = 32
/** A scheme, a data URI or a CSS image function: a resource to load. */
const externalResource = /:\/\/|data:|image-set\(|image\(/i
const internalReference = /^#[A-Za-z_][\w.-]*$/
const number = String.raw`[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?`
const viewBox = new RegExp(
  String.raw`^\s*(${number})[\s,]+(${number})[\s,]+(${number})[\s,]+(${number})\s*$`,
)

export type SvgFigureCheck =
  { svg: string; problem: null } | { svg: null; problem: string }

const refused = (problem: string): SvgFigureCheck => ({ svg: null, problem })

const escapeText = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeAttribute = (value: string) =>
  escapeText(value).replace(/"/g, '&quot;')

/** The reason an attribute is refused, null when it is kept. */
function attributeProblem(element: string, attribute: string, value: string) {
  if (/^on/i.test(attribute))
    return `The event attribute "${attribute}" is refused`
  if (!attributes.has(attribute))
    return `The attribute "${attribute}" is refused on <${element}>`
  if (attribute === 'xmlns' && value !== svgNamespace)
    return `"xmlns" must be "${svgNamespace}"`
  if (attribute === 'xmlns:xlink' && value !== xlinkNamespace)
    return `"xmlns:xlink" must be "${xlinkNamespace}"`
  if (namespaces.has(attribute)) return null
  if (references.has(attribute) && !internalReference.test(value))
    return `"${attribute}" must point inside the figure (#id)`
  if (/@import/i.test(value))
    return `"${attribute}" may not import a style sheet`
  if (externalResource.test(value))
    return `"${attribute}" may not reach an external resource`
  if (attribute === 'style' && value.includes('\\'))
    return '"style" may not hold a CSS escape'
  for (const [, target = ''] of value.matchAll(/url\(\s*['"]?([^)'"]*)/gi))
    if (!internalReference.test(target.trim()))
      return `"${attribute}" must use url(#id) only`
  return null
}

interface Open {
  name: string
  /** Length of the output once the opening tag was written. */
  start: number
  /** Whether a `<use>` sits inside it, for the `<use>` that copies it. */
  holdsUse: boolean
}

/**
 * Checks the SVG of a figure and returns the form to store, written again
 * from the tree the parser read; or the first reason it is refused.
 */
export function checkSvgFigure(source: string): SvgFigureCheck {
  const size = new TextEncoder().encode(source).length
  if (size > figureMaxBytes)
    return refused(
      `The figure weighs ${size} bytes, more than ${figureMaxBytes}`,
    )
  const parser = new SaxesParser({ xmlns: false, position: false })
  let problem: string | null = null
  const refuse = (reason: string) => {
    problem ??= reason
  }
  let output = ''
  const stack: Open[] = []
  const ids = new Map<string, Open>()
  const uses: string[] = []
  parser.on('doctype', () => refuse('A DOCTYPE is not allowed'))
  parser.on('processinginstruction', ({ target }) =>
    refuse(`The processing instruction "${target}" is not allowed`),
  )
  parser.on('comment', () => refuse('A comment is not allowed'))
  parser.on('cdata', () => refuse('A CDATA section is not allowed'))
  parser.on('text', (text) => {
    // Outside the root, saxes refuses any text but blanks itself.
    const parent = stack.at(-1)?.name ?? ''
    if (textElements.has(parent)) output += escapeText(text)
    else if (/\S/.test(text))
      refuse(
        `Text is only allowed in <text>, <tspan>, <title> or <desc>, not in <${parent}>`,
      )
  })
  parser.on('opentag', ({ name, attributes: values }) => {
    const open: Open = { name, start: 0, holdsUse: false }
    if (!elements.has(name)) refuse(`The element <${name}> is refused`)
    else if (stack.length === 0) {
      if (name !== 'svg') refuse('The root element must be <svg>')
      else if (values.xmlns !== svgNamespace)
        refuse(`The root <svg> must declare xmlns="${svgNamespace}"`)
      const box = viewBox.exec(values.viewBox ?? '')
      if (!box || Number(box[3]) <= 0 || Number(box[4]) <= 0)
        refuse('The root <svg> needs a viewBox of a positive size')
    }
    output += `<${name}`
    for (const [attribute, value] of Object.entries(values)) {
      const reason = attributeProblem(name, attribute, value)
      if (reason) refuse(reason)
      output += ` ${attribute}="${escapeAttribute(value)}"`
    }
    output += '>'
    open.start = output.length
    if (name === 'use') {
      uses.push((values.href ?? values['xlink:href'] ?? '').slice(1))
      for (const parent of stack) parent.holdsUse = true
    }
    if (values.id !== undefined) {
      // react-native-svg keeps the last element of an id, saxes the first:
      // a repeated id could hide a <use> that copies itself.
      if (ids.has(values.id)) refuse(`The id "${values.id}" is repeated`)
      else ids.set(values.id, open)
    }
    stack.push(open)
  })
  parser.on('closetag', ({ name }) => {
    const open = stack.pop()!
    // An empty element closes itself.
    if (output.length === open.start) output = `${output.slice(0, -1)}/>`
    else output += `</${name}>`
  })
  try {
    parser.write(source).close()
  } catch (error) {
    // Malformed XML, or an entity XML does not predefine: a refusal met
    // before it, such as a DOCTYPE, explains it better.
    return refused(
      problem ??
        `The figure is not well-formed XML: ${(error as Error).message}`,
    )
  }
  if (problem) return refused(problem)
  if (uses.length > figureMaxUses)
    return refused(
      `The figure has ${uses.length} <use>, more than ${figureMaxUses}`,
    )
  for (const id of uses) {
    const target = ids.get(id)
    if (!target) return refused(`<use> points to "#${id}", which is absent`)
    if (target.name === 'use' || target.holdsUse)
      return refused(`<use> may not copy "#${id}", which holds a <use>`)
  }
  return { svg: output, problem: null }
}
