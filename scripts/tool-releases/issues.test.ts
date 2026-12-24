import { describe, expect, it } from 'vitest'
import type { Release, ToolCheck } from './check.ts'
import { syncIssues } from './issues.ts'
import { issueFor } from './report.ts'
import { fakeGithub, json, tool } from './test/fake-github.ts'

const repository = 'family/promethee'
const listPage = (page: number) =>
  `GET /repos/${repository}/issues?state=open&per_page=100&page=${page}`
const latest: Release = {
  version: '26.3',
  tag: '26.3',
  url: 'https://github.com/FreeCAD/FreeCAD/releases/tag/26.3',
  publishedOn: '2026-12-03',
}
const freecad: ToolCheck = { tool: tool(), status: 'update', latest }
const orca: ToolCheck = {
  tool: tool({ id: 'orcaslicer', name: 'OrcaSlicer', validatedVersion: null }),
  status: 'unvalidated',
  latest: { ...latest, version: '2.5.4' },
}
const freecadIssue = issueFor(freecad)!

describe('syncIssues', () => {
  it('opens one issue per tool to validate', async () => {
    const created: unknown[] = []
    const fetch = fakeGithub({
      [listPage(1)]: () =>
        json([
          // A pull request carrying the marker is not an issue.
          { number: 3, title: 'PR', body: freecadIssue.body, pull_request: {} },
          { number: 4, title: 'Autre sujet', body: null },
        ]),
      [`POST /repos/${repository}/issues`]: (body) => {
        created.push(body)
        return json({ number: 10 + created.length }, 201)
      },
    })

    const actions = await syncIssues({ fetch, token: 't' }, repository, [
      freecad,
      orca,
      { tool: tool({ id: 'solidcraft' }), status: 'up-to-date', latest },
    ])

    expect(actions).toEqual([
      { toolId: 'freecad', action: 'created', number: 11 },
      { toolId: 'orcaslicer', action: 'created', number: 12 },
    ])
    expect(created).toEqual([freecadIssue, issueFor(orca)])
  })

  it('updates the open issue of a tool instead of opening another', async () => {
    const patched: unknown[] = []
    const fetch = fakeGithub({
      [listPage(1)]: () =>
        json([
          {
            number: 7,
            title: 'Nouvelle version de FreeCAD (26.2) : revalider …',
            body: '<!-- tool-release-watch:freecad -->\nancienne version',
          },
        ]),
      [`PATCH /repos/${repository}/issues/7`]: (body) => {
        patched.push(body)
        return json({ number: 7 })
      },
    })

    const actions = await syncIssues({ fetch }, repository, [freecad])

    expect(actions).toEqual([
      { toolId: 'freecad', action: 'updated', number: 7 },
    ])
    expect(patched).toEqual([freecadIssue])
  })

  it('leaves an issue alone when its version is unchanged, ticked boxes included', async () => {
    const fetch = fakeGithub({
      [listPage(1)]: () =>
        json([
          {
            number: 7,
            title: freecadIssue.title,
            body: freecadIssue.body.replace(
              '- [ ] `freecad`',
              '- [x] `freecad`',
            ),
          },
        ]),
    })

    const actions = await syncIssues({ fetch }, repository, [freecad])

    expect(actions).toEqual([
      { toolId: 'freecad', action: 'unchanged', number: 7 },
    ])
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('reads every page of open issues before deciding', async () => {
    const fullPage = Array.from({ length: 100 }, (_, index) => ({
      number: 100 + index,
      title: 'Autre sujet',
      body: '',
    }))
    const fetch = fakeGithub({
      [listPage(1)]: () => json(fullPage),
      [listPage(2)]: () =>
        json([
          { number: 7, title: freecadIssue.title, body: freecadIssue.body },
        ]),
    })

    expect(await syncIssues({ fetch }, repository, [freecad])).toEqual([
      { toolId: 'freecad', action: 'unchanged', number: 7 },
    ])
  })

  it('does not call GitHub when nothing needs validating', async () => {
    const fetch = fakeGithub({})

    expect(
      await syncIssues({ fetch }, repository, [
        { tool: tool(), status: 'error', message: 'HTTP 503' },
      ]),
    ).toEqual([])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('fails when GitHub refuses the write', async () => {
    const fetch = fakeGithub({
      [listPage(1)]: () => json([]),
      [`POST /repos/${repository}/issues`]: () => json({}, 403),
    })

    await expect(syncIssues({ fetch }, repository, [freecad])).rejects.toThrow(
      'GitHub POST /repos/family/promethee/issues : HTTP 403',
    )
  })
})
