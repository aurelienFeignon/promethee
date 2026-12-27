// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Markdown } from './Markdown'
import { parseBlocks, parseInline } from '@promethee/api-client'

afterEach(cleanup)

const show = (source: string) => render(<Markdown source={source} />).container

describe('restricted Markdown', () => {
  it('renders paragraphs, emphasis, lists and code as elements', () => {
    const container = show(
      [
        '# Titre',
        'Un **gras**, un *italique*, un __autre__ et un _autre_ ; `Pad` en ligne.',
        'suite du paragraphe',
        '',
        '- premier',
        '  suite du premier',
        '* second',
        '',
        '1. un',
        '2) deux',
        '',
        '```python',
        'print("<b>")',
        '```',
      ].join('\n'),
    )
    expect(screen.getByText('Titre')).toBeTruthy()
    expect(container.querySelector('strong')?.textContent).toBe('gras')
    expect(container.querySelectorAll('em')).toHaveLength(2)
    expect(container.querySelector('p code')?.textContent).toBe('Pad')
    expect(screen.getByText(/suite du paragraphe/)).toBeTruthy()
    const items = [...container.querySelectorAll('ul > li')].map(
      (item) => item.textContent,
    )
    expect(items).toEqual(['premier suite du premier', 'second'])
    expect(container.querySelectorAll('ol > li')).toHaveLength(2)
    expect(container.querySelector('pre code')?.textContent).toBe(
      'print("<b>")',
    )
    expect(container.querySelector('b')).toBeNull()
  })

  it('keeps snake_case words and unclosed code blocks as they are', () => {
    expect(show('mon_fichier_test').querySelector('em')).toBeNull()
    cleanup()
    expect(parseBlocks('```\nen cours')).toEqual([
      { kind: 'code', text: 'en cours' },
    ])
    expect(parseBlocks('a\r\n\r\nb')).toEqual([
      { kind: 'paragraph', text: 'a' },
      { kind: 'paragraph', text: 'b' },
    ])
  })

  it('opens links of the list only, in a new tab without referrer', () => {
    const container = show(
      'Voir [le wiki](https://wiki.freecad.org/Sketcher) et [la leçon](/paths/freecad).',
    )
    const [wiki, lesson] = [...container.querySelectorAll('a')]
    expect(wiki?.getAttribute('href')).toBe('https://wiki.freecad.org/Sketcher')
    expect(wiki?.getAttribute('rel')).toBe('noopener noreferrer nofollow')
    expect(wiki?.getAttribute('target')).toBe('_blank')
    expect(lesson?.getAttribute('href')).toBe('/paths/freecad')
    expect(lesson?.getAttribute('target')).toBeNull()
  })

  // Injections the model could write: none becomes markup or a link.
  it.each([
    ['<script>alert(1)</script>', '<script>alert(1)</script>'],
    ['<img src=x onerror=alert(1)>', '<img src=x onerror=alert(1)>'],
    ['[clique](javascript:alert(1))', 'clique'],
    ['[données](data:text/html;base64,PHNjcmlwdD4=)', 'données'],
    ['[ailleurs](https://evil.example/freecad.org)', 'ailleurs'],
    ['[presque](https://freecad.org.evil.example/)', 'presque'],
    ['[sans tls](http://wiki.freecad.org/)', 'sans tls'],
    ['![schéma](https://wiki.freecad.org/image.png)', 'schéma'],
    ['![](https://evil.example/pixel.gif)', ''],
  ])('renders %s as text', (source, text) => {
    const container = show(source)
    expect(container.querySelector('script, img, a, iframe')).toBeNull()
    expect(container.textContent).toBe(text)
  })

  it('reads headings, titles of links and nesting as a reader would', () => {
    const allow = (href: string) => (href.startsWith('/') ? href : null)
    expect(parseBlocks('## Titre ##\n# C#\n#\tTab')).toEqual([
      { kind: 'heading', text: 'Titre' },
      { kind: 'heading', text: 'C#' },
      { kind: 'heading', text: 'Tab' },
    ])
    expect(parseInline('[a](/b "titre") [c]( /d(e) )', allow)).toEqual([
      { kind: 'link', href: '/b', children: ['a'] },
      ' ',
      { kind: 'link', href: '/d(e)', children: ['c'] },
    ])
    // Unclosed, too deep, too long or badly nested: text.
    expect(parseInline('[a](/b "x', allow)).toEqual(['[a](/b "x'])
    expect(parseInline('[a](/b((c)))', allow)).toEqual(['[a](/b((c)))'])
    expect(parseInline('[a](/b x)', allow)).toEqual(['[a](/b x)'])
    expect(parseInline('[a]()', allow)).toEqual(['[a]()'])
    expect(parseInline(`[a](/${'x'.repeat(3000)})`, allow)).toHaveLength(1)
    expect(parseInline('``a`b``', allow)).toEqual([
      { kind: 'code', text: 'a`b' },
    ])
    expect(parseInline('**a** __b__ *c* _d_ a_b_c ** e', allow)).toEqual([
      { kind: 'strong', children: ['a'] },
      ' ',
      { kind: 'strong', children: ['b'] },
      ' ',
      { kind: 'em', children: ['c'] },
      ' ',
      { kind: 'em', children: ['d'] },
      ' a_b_c ** e',
    ])
    expect(parseInline('_a_b', allow)).toEqual(['_a_b'])
    expect(parseInline('[a](/b ) [c] d `e', allow)).toEqual([
      { kind: 'link', href: '/b', children: ['a'] },
      ' [c] d `e',
    ])
    expect(parseInline('voir [x](https://ailleurs.test/)', allow)).toEqual([
      'voir ',
      'x',
    ])
    // Four levels deep, the text stays plain.
    expect(
      JSON.stringify(parseInline('**a __b _c [d](/e)_ __**', allow)),
    ).toContain('"href":"/e","children":["d"]')
    expect(parseInline('*****x*****', allow).length).toBeGreaterThan(0)
    expect(
      JSON.stringify(parseInline('*a _b **c [d](/e) f** g_ h*', allow)),
    ).toContain('"href":"/e"')
  })

  // A trap the model could write: openers without closers, and a heading
  // of spaces. Read in linear time, it renders at once.
  it('renders a 16 KB trap quickly', () => {
    const trap = [
      '**['.repeat(2000),
      '`'.repeat(500) + ' x',
      '# ' + ' '.repeat(5000) + 'a',
      '_'.repeat(2000),
      '[a]('.repeat(500),
      '![b]('.repeat(300),
    ].join('\n')
    expect(trap.length).toBeGreaterThan(16_000)
    const started = performance.now()
    const container = show(trap)
    expect(performance.now() - started).toBeLessThan(2000)
    expect(container.querySelector('a, img')).toBeNull()
  })
})
