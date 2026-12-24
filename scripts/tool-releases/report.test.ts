import { describe, expect, it } from 'vitest'
import type { Release, ToolCheck } from './check.js'
import { renderReport } from './report.js'
import { tool } from './test/fake-github.js'

const latest: Release = {
  version: '26.3',
  url: 'https://github.com/FreeCAD/FreeCAD/releases/tag/26.3',
  publishedOn: '2026-12-03',
}

describe('renderReport', () => {
  it('lists each tool with its state and courses', () => {
    const checks: ToolCheck[] = [
      { tool: tool(), status: 'update', latest },
      {
        tool: tool({ name: 'OrcaSlicer', validatedVersion: '2.5.4' }),
        status: 'up-to-date',
        latest: { ...latest, version: '2.5.4', publishedOn: null },
      },
      {
        tool: tool({
          name: 'ElegooSlicer',
          validatedVersion: null,
          validatedOn: null,
        }),
        status: 'unvalidated',
        latest,
      },
      {
        tool: tool({ name: 'Outil web', courses: [] }),
        status: 'manual',
        url: 'https://example.org',
      },
      {
        tool: tool({ name: 'SolidCraft' }),
        status: 'error',
        message: 'GitHub | HTTP\n503',
      },
    ]

    expect(renderReport(checks, '2026-12-24')).toBe(
      [
        '# Veille des versions d’outils du 2026-12-24',
        '',
        '| Outil | Version validée | Dernière version stable | État | Parcours |',
        '| --- | --- | --- | --- | --- |',
        '| FreeCAD | 1.0.2 (2026-06-01) | [26.3](https://github.com/FreeCAD/FreeCAD/releases/tag/26.3) du 2026-12-03 | Nouvelle version : revalider | `freecad`, `custom-object` |',
        '| OrcaSlicer | 2.5.4 (2026-06-01) | [2.5.4](https://github.com/FreeCAD/FreeCAD/releases/tag/26.3) | À jour | `freecad`, `custom-object` |',
        '| ElegooSlicer | à valider | [26.3](https://github.com/FreeCAD/FreeCAD/releases/tag/26.3) du 2026-12-03 | Version à valider | `freecad`, `custom-object` |',
        '| Outil web | 1.0.2 (2026-06-01) | [page officielle](https://example.org) | Suivi manuel | aucun |',
        '| SolidCraft | 1.0.2 (2026-06-01) | GitHub \\| HTTP 503 | Erreur | `freecad`, `custom-object` |',
        '',
        'Procédure de validation : `docs/veille-versions-outils.md`.',
        '',
      ].join('\n'),
    )
  })
})
