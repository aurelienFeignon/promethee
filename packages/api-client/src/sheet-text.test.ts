import { describe, expect, it } from 'vitest'
import { sheetBlocks, sheetPlainText, sheetSpans } from './sheet-text'

describe('a reviewed text', () => {
  it('splits its code spans', () => {
    expect(sheetSpans('Ouvre `Préparer` puis `Trancher`.')).toEqual([
      { text: 'Ouvre ', code: false },
      { text: 'Préparer', code: true },
      { text: ' puis ', code: false },
      { text: 'Trancher', code: true },
      { text: '.', code: false },
    ])
  })

  it('keeps its paragraphs and its lists', () => {
    expect(sheetBlocks('Un.\n\n- a ;\n- b.\n\nDeux\n- pas une liste')).toEqual([
      { kind: 'paragraph', text: 'Un.' },
      { kind: 'list', items: ['a ;', 'b.'] },
      { kind: 'paragraph', text: 'Deux\n- pas une liste' },
    ])
  })

  it('reads as plain words, backticks dropped', () => {
    expect(sheetPlainText('Choisis `PLA` :\n\n- `0,20 mm` ;\n- 15 %.')).toBe(
      'Choisis PLA :\n\n- 0,20 mm ;\n- 15 %.',
    )
  })
})
