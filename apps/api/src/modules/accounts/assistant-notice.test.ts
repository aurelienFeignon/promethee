import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  assistantNotice,
  assistantNoticeDigest,
  assistantNoticeVersion,
} from '@promethee/contracts'

describe('notice of the child’s assistant (ADR 0003, consentement conjoint)', () => {
  it('locks its text to its version: a change asks both accords again', () => {
    // Changing the text: bump `assistantNoticeVersion`, then copy the new
    // digest here and in `assistantNoticeDigest`.
    expect(
      createHash('sha256')
        .update(JSON.stringify(assistantNotice))
        .digest('hex'),
    ).toBe(assistantNoticeDigest)
    expect(assistantNoticeVersion).toMatch(/^ai-notice-\d{4}-\d{2}-\d{2}/)
  })

  it('says, in both languages and to both readers, what leaves and for how long', () => {
    for (const reader of [assistantNotice.parent, assistantNotice.child])
      for (const [locale, text] of Object.entries(reader)) {
        const all = text.join(' ')
        expect(all, locale).toContain('Anthropic')
        expect(all, locale).toMatch(/30 (jours|days)/)
        expect(all, locale).toMatch(/2 (ans|years)/)
      }
    expect(assistantNotice.parent.fr.join(' ')).toMatch(/retirer ce droit/)
    expect(assistantNotice.parent.en.join(' ')).toMatch(/withdraw this right/)
    expect(assistantNotice.child.fr.join(' ')).toMatch(/pas une personne/)
  })
})
