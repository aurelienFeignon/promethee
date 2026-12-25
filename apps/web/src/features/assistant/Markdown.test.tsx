// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Markdown } from './Markdown'
import { parseBlocks } from './markdown'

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
})
