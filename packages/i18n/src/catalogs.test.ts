import { describe, expect, it } from 'vitest'
import { errorCodeSchema } from '../../contracts/src/index'
import { createI18n, resolveLocale, resources } from './index'

describe('translations', () => {
  it('has equivalent French and English catalogs and covers every API error', () => {
    for (const namespace of Object.keys(
      resources.fr,
    ) as (keyof typeof resources.fr)[]) {
      expect(Object.keys(resources.fr[namespace]).sort()).toEqual(
        Object.keys(resources.en[namespace]).sort(),
      )
    }
    expect(Object.keys(resources.fr.errors).sort()).toEqual(
      [...errorCodeSchema.options].sort(),
    )
  })

  it('formats ICU messages and uses the negotiated locale', async () => {
    expect(resolveLocale('en-GB;q=0.3, fr-FR;q=0.9')).toBe('fr')
    expect(resolveLocale('de, en;q=0')).toBe('fr')
    const i18n = await createI18n('fr')
    expect(
      i18n.t('dashboard:connected', { name: 'Prométhée', version: 1 }),
    ).toContain('Connecté à')
    await i18n.changeLanguage('en')
    expect(
      i18n.t('dashboard:connected', { name: 'Prométhée', version: 1 }),
    ).toContain('Connected to')
  })

  it('agrees the resistors that heat with their number', async () => {
    const i18n = await createI18n('fr')
    const hot = (parts: string, count: number) =>
      i18n.t('inventory:circuitIssue_resistor-hot', {
        parts,
        count,
        milliamps: 300,
      })
    expect(hot('R1', 1)).toMatch(
      /^R1 relie seule les deux bornes de la source : environ 300 mA la traversent, assez pour la faire chauffer\./,
    )
    expect(hot('R1, R2', 2)).toMatch(
      /^R1, R2 relient seules les deux bornes de la source : environ 300 mA les traversent, assez pour les faire chauffer\./,
    )
    await i18n.changeLanguage('en')
    expect(hot('R1', 1)).toMatch(
      /^R1 alone joins .* go through it, enough to make it heat up\./,
    )
    expect(hot('R1, R2', 2)).toMatch(
      /^R1, R2 alone join .* go through them, enough to make them heat up\./,
    )
  })
})
