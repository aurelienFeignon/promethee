import { describe, expect, it } from 'vitest'
import { figureMaxBytes } from './curriculum'
import { SaxesParser } from 'saxes'
import { checkSvgFigure, figureMaxUses } from './svg-figure'

const svgFigureProblem = (svg: string) => checkSvgFigure(svg).problem

const open =
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 120 80">'
/** A figure whose body is `inner`. */
const figure = (inner: string) => `${open}${inner}</svg>`

describe('checkSvgFigure', () => {
  it('accepts a dimensioned drawing with its markers, gradient and labels', () => {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
${open}
  <title>Plaque cotée</title>
  <desc>Rectangle et ses deux cotes.</desc>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0 0L10 5L0 10z" fill="#0f172a"/>
    </marker>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e2e8f0"/>
      <stop offset="1" stop-color="#94a3b8"/>
    </linearGradient>
    <g id="hole"><circle r="3" fill="none" stroke="#0f172a"/></g>
  </defs>
  <rect x="20" y="20" width="80" height="50" rx="2" fill="url(#metal)" stroke="#0f172a" stroke-width="1.5"/>
  <use href="#hole" x="35" y="45"/>
  <use xlink:href="#hole" x="85" y="45"/>
  <line x1="20" y1="10" x2="100" y2="10" stroke="#005b80" marker-start="url(#arrow)" marker-end="url( '#arrow' )"/>
  <polyline points="0,0 5,5" fill="none" stroke="#000"/>
  <polygon points="0,0 5,5 0,5" style="fill: #f97316; stroke: url(#metal)"/>
  <ellipse cx="60" cy="45" rx="4" ry="2"/>
  <text x="60" y="8" text-anchor="middle" font-family="system-ui, sans-serif" font-size="6">40 mm <tspan font-weight="700">&amp; 25 mm</tspan> &#8960;</text>
  <g transform="rotate(-90 10 45)" opacity="0.8"><text xml:lang="fr">25</text></g>
</svg>`
    expect(svgFigureProblem(svg)).toBeNull()
  })

  it('writes the figure again from its tree, which reads the same', () => {
    const { svg } = checkSvgFigure(`<?xml version="1.0" encoding="UTF-8"?>
${open}
  <g id="hole" stroke='#0f172a'><circle r="3"></circle></g>
  <use href="#hole" x="35"/>
  <text x="6" font-family="Inter &amp; system-ui">40 &lt; 41 mm <tspan>&#8960;</tspan></text>
</svg>
`)
    expect(svg).toBe(
      `${open}<g id="hole" stroke="#0f172a"><circle r="3"/></g><use href="#hole" x="35"/><text x="6" font-family="Inter &amp; system-ui">40 &lt; 41 mm <tspan>⌀</tspan></text></svg>`,
    )
    // Read again, the rewritten form is accepted as it is.
    expect(checkSvgFigure(svg!).svg).toBe(svg)
    const names: string[] = []
    const parser = new SaxesParser()
    parser.on('opentag', ({ name }) => names.push(name))
    parser.write(svg!).close()
    expect(names).toEqual(['svg', 'g', 'circle', 'use', 'text', 'tspan'])
  })

  it('refuses the comment that react-native-svg would close at once', () => {
    // saxes reads one comment up to "-->" ; react-native-svg ends it at
    // "<!-->" and would draw the remote image (review B2).
    const payload = figure(
      '<g><!--> <image href="https://evil.example/x.png" width="100" height="100" id="--> "/></g>',
    )
    expect(checkSvgFigure(payload)).toEqual({
      svg: null,
      problem: 'A comment is not allowed',
    })
  })

  it.each([
    ['a script', figure('<script>alert(1)</script>'), '<script>'],
    [
      'a foreign object',
      figure('<foreignObject><p>Hi</p></foreignObject>'),
      '<foreignObject>',
    ],
    ['an image', figure('<image href="#x"/>'), '<image>'],
    ['a link', figure('<a href="#x"><text>Go</text></a>'), '<a>'],
    ['a style element', figure('<style>rect{fill:red}</style>'), '<style>'],
    ['an animation', figure('<animate attributeName="x"/>'), '<animate>'],
    [
      'a prefixed element',
      figure('<svg:script xmlns:svg="http://www.w3.org/2000/svg"/>'),
      '<svg:script>',
    ],
    ['an event attribute', figure('<rect onclick="alert(1)"/>'), 'onclick'],
    [
      'an event attribute in capitals',
      figure('<rect ONLOAD="alert(1)"/>'),
      'ONLOAD',
    ],
    ['an unknown attribute', figure('<rect class="x"/>'), '"class"'],
    [
      'an external reference',
      figure('<use href="https://example.com/a.svg#x"/>'),
      'inside the figure',
    ],
    [
      'an external xlink reference',
      figure('<use xlink:href="other.svg#x"/>'),
      'inside the figure',
    ],
    [
      'a script reference',
      figure('<use href="javascript:alert(1)"/>'),
      'inside the figure',
    ],
    [
      'an external url() in a style',
      figure('<rect style="fill: url(https://example.com/a.svg#p)"/>'),
      'external resource',
    ],
    [
      'an external url() in a presentation attribute',
      figure('<rect fill="url(other.svg#p)"/>'),
      'url(#id)',
    ],
    [
      'a data url()',
      figure('<rect style="fill:url(data:image/svg+xml,x)"/>'),
      'external resource',
    ],
    [
      'an address in any attribute',
      figure('<text font-family="https://example.com/font">A</text>'),
      'external resource',
    ],
    [
      'a data URI in any attribute',
      figure('<rect fill="data:image/png;base64,AA"/>'),
      'external resource',
    ],
    [
      'an image-set()',
      figure('<rect style="fill: image-set(\'a.png\' 1x)"/>'),
      'external resource',
    ],
    [
      'an image()',
      figure('<rect style="fill: image(\'a.png\')"/>'),
      'external resource',
    ],
    ['a comment', figure('<!-- note -->'), 'comment'],
    ['a CDATA section', figure('<text><![CDATA[40]]></text>'), 'CDATA'],
    [
      'text outside a text element',
      figure('<g>Plaque</g>'),
      'only allowed in <text>',
    ],
    ['text outside the root', `${figure('')}Plaque`, 'well-formed'],
    [
      'another namespace inside',
      figure('<g xmlns="http://www.w3.org/1999/xhtml"/>'),
      '"xmlns" must be',
    ],
    [
      'a <use> of a group that holds one',
      figure(
        '<g id="a"><rect/></g><g id="b"><use href="#a"/></g><use href="#b"/>',
      ),
      'holds a <use>',
    ],
    [
      'a <use> of a <use>',
      figure('<rect id="a"/><use id="b" href="#a"/><use href="#b"/>'),
      'holds a <use>',
    ],
    [
      'a <use> of its own group',
      figure('<g id="a"><use href="#a"/></g>'),
      'holds a <use>',
    ],
    [
      'a repeated id, which react-native-svg resolves to the last one',
      figure('<g id="a"><rect/></g><g id="a"><use href="#a"/></g>'),
      'repeated',
    ],
    ['a <use> without a target', figure('<use x="1"/>'), 'absent'],
    ['a <use> of nothing', figure('<use href="#absent"/>'), 'absent'],
    [
      'too many <use>',
      figure(`<rect id="a"/>${'<use href="#a"/>'.repeat(figureMaxUses + 1)}`),
      `more than ${figureMaxUses}`,
    ],
    [
      'an import in a style',
      figure('<rect style="@import \'a.css\'"/>'),
      'import',
    ],
    [
      'a CSS escape in a style',
      figure('<rect style="fill: u\\72l(a.svg)"/>'),
      'escape',
    ],
    [
      'another xlink namespace',
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="urn:x" viewBox="0 0 1 1"/>',
      'xmlns:xlink',
    ],
    [
      'a DOCTYPE',
      `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">${figure('')}`,
      'DOCTYPE',
    ],
    [
      'an entity declared in a DOCTYPE',
      `<!DOCTYPE svg [<!ENTITY big "x">]>${figure('<text>&big;</text>')}`,
      'DOCTYPE',
    ],
    ['an undefined entity', figure('<text>&big;</text>'), 'well-formed'],
    [
      'a style sheet instruction',
      `<?xml-stylesheet href="a.css"?>${figure('')}`,
      'xml-stylesheet',
    ],
    ['malformed XML', figure('<rect>'), 'well-formed'],
    ['another root', '<g xmlns="http://www.w3.org/2000/svg"/>', '<svg>'],
    ['a missing namespace', '<svg viewBox="0 0 1 1"/>', 'xmlns'],
    [
      'a missing viewBox',
      '<svg xmlns="http://www.w3.org/2000/svg" width="10"/>',
      'viewBox',
    ],
    [
      'an empty viewBox',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 0 10"/>',
      'viewBox',
    ],
    [
      'an unreadable viewBox',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 wide"/>',
      'viewBox',
    ],
  ])('refuses %s', (_name, svg, reason) => {
    expect(svgFigureProblem(svg)).toContain(reason)
  })

  it('refuses a figure past 64 KiB, counted in UTF-8 bytes', () => {
    const fill = (length: number) =>
      figure(`<desc>${'é'.repeat(length)}</desc>`)
    const base = new TextEncoder().encode(fill(0)).length
    const room = Math.floor((figureMaxBytes - base) / 2)
    expect(svgFigureProblem(fill(room))).toBeNull()
    expect(svgFigureProblem(fill(room + 1))).toContain(
      `more than ${figureMaxBytes}`,
    )
  })
})
