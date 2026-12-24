import { describe, expect, it } from 'vitest'
import type { Release, ToolCheck } from './check.js'
import { issueFor, syncIssues } from './issues.js'
import { fakeGithub, json, tool } from './test/fake-github.js'

const repository = 'family/promethee'
const listPage = (page: number) =>
  `GET /repos/${repository}/issues?state=open&labels=tool-release-watch&per_page=100&page=${page}`
const createLabel = `POST /repos/${repository}/labels`
const createIssue = `POST /repos/${repository}/issues`
const bot = { login: 'github-actions[bot]' }
const latest: Release = {
  version: '26.3',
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
  it('opens one labelled issue per tool to validate, creating the label once', async () => {
    const labels: unknown[] = []
    const created: unknown[] = []
    const fetch = fakeGithub({
      [listPage(1)]: () =>
        json([
          // A pull request carrying the marker is not an issue.
          {
            number: 3,
            title: 'PR',
            body: freecadIssue.body,
            user: bot,
            pull_request: {},
          },
          { number: 4, title: 'Autre sujet', body: null, user: null },
        ]),
      [createLabel]: (body) => {
        labels.push(body)
        return json({}, 201)
      },
      [createIssue]: (body) => {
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
    expect(labels).toEqual([
      expect.objectContaining({ name: 'tool-release-watch' }),
    ])
    expect(created).toEqual([
      { ...freecadIssue, labels: ['tool-release-watch'] },
      { ...issueFor(orca), labels: ['tool-release-watch'] },
    ])
  })

  it('ignores an issue carrying the marker that the workflow did not open', async () => {
    const fetch = fakeGithub({
      [listPage(1)]: () =>
        json([
          {
            number: 7,
            title: freecadIssue.title,
            body: freecadIssue.body,
            user: { login: 'someone' },
          },
        ]),
      // The label already exists: GitHub answers 422.
      [createLabel]: () => json({ message: 'Validation Failed' }, 422),
      [createIssue]: () => json({ number: 8 }, 201),
    })

    expect(await syncIssues({ fetch }, repository, [freecad])).toEqual([
      { toolId: 'freecad', action: 'created', number: 8 },
    ])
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
            user: bot,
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
            user: bot,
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
      user: bot,
    }))
    const fetch = fakeGithub({
      [listPage(1)]: () => json(fullPage),
      [listPage(2)]: () =>
        json([
          {
            number: 7,
            title: freecadIssue.title,
            body: freecadIssue.body,
            user: bot,
          },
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

  it.each([
    [createLabel, 'GitHub POST /repos/family/promethee/labels : HTTP 403'],
    [createIssue, 'GitHub POST /repos/family/promethee/issues : HTTP 403'],
  ])('fails when GitHub refuses %s', async (refused, message) => {
    const fetch = fakeGithub({
      [listPage(1)]: () => json([]),
      [createLabel]: () => json({}, 201),
      [createIssue]: () => json({ number: 8 }, 201),
      [refused]: () => json({}, 403),
    })

    await expect(syncIssues({ fetch }, repository, [freecad])).rejects.toThrow(
      message,
    )
  })
})

describe('issueFor', () => {
  it('asks to revalidate the courses on a new release', () => {
    const issue = issueFor({ tool: tool(), status: 'update', latest })

    expect(issue?.title).toBe(
      'Nouvelle version de FreeCAD (26.3) : revalider les parcours freecad, custom-object',
    )
    expect(issue?.body).toContain('<!-- tool-release-watch:freecad -->')
    expect(issue?.body).toContain(
      'FreeCAD 26.3 est la dernière version stable, publiée le 2026-12-03 : [notes de version](https://github.com/FreeCAD/FreeCAD/releases/tag/26.3).',
    )
    expect(issue?.body).toContain(
      'Version validée dans `content/tools.json` : 1.0.2 (2026-06-01).',
    )
    expect(issue?.body).toContain('- [ ] `freecad`\n- [ ] `custom-object`')
    expect(issue?.body).toContain('docs/veille-versions-outils.md')
  })

  it('asks for a first validation when none is recorded', () => {
    const issue = issueFor({
      tool: tool({ validatedVersion: null, validatedOn: null }),
      status: 'unvalidated',
      latest: { ...latest, publishedOn: null },
    })

    expect(issue?.title).toBe(
      'Version de FreeCAD à valider (26.3) : parcours freecad, custom-object',
    )
    expect(issue?.body).toContain(
      'FreeCAD 26.3 est la dernière version stable : [notes de version]',
    )
    expect(issue?.body).toContain('`content/tools.json` : à valider.')
  })

  it.each<ToolCheck>([
    { tool: tool(), status: 'up-to-date', latest },
    { tool: tool(), status: 'manual', url: 'https://example.org' },
    { tool: tool(), status: 'error', message: 'HTTP 503' },
    { tool: tool({ courses: [] }), status: 'update', latest },
  ])('opens nothing for a $status check of $tool.courses', (check) => {
    expect(issueFor(check)).toBeNull()
  })
})
