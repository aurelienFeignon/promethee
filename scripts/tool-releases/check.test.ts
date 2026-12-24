import { describe, expect, it } from 'vitest'
import {
  checkTool,
  checkTools,
  compareVersions,
  parseStableVersion,
} from './check.ts'
import { fakeGithub, json, release, tool } from './test/fake-github.ts'

const latestPath = 'GET /repos/FreeCAD/FreeCAD/releases/latest'
const page = (number: number) =>
  `GET /repos/FreeCAD/FreeCAD/releases?per_page=100&page=${number}`

describe('parseStableVersion', () => {
  it.each([
    ['v2.5.4', '2.5.4'],
    ['V1.5.3.5', '1.5.3.5'],
    ['26.3', '26.3'],
  ])('reads %s as %s', (tag, version) => {
    expect(parseStableVersion(tag)).toBe(version)
  })

  it.each([
    'v2.5.0-rc',
    'v2.5.0-beta',
    '26.3rc3',
    'weekly-2026.12.23',
    'nightly-builds',
    'v0.70.0-nightly.20261224.240.1',
  ])('rejects the pre-release tag %s', (tag) => {
    expect(parseStableVersion(tag)).toBeNull()
  })
})

describe('compareVersions', () => {
  it.each([
    ['26.3', '1.0.2', 1],
    ['2.5.4', '2.5.10', -1],
    ['1.5.3.5', '1.5.3', 1],
    ['2.5', '2.5.0', 0],
  ])('compares %s with %s', (left, right, expected) => {
    expect(compareVersions(left, right)).toBe(expected)
  })
})

describe('checkTool', () => {
  it('takes the release GitHub marks as latest when it is stable', async () => {
    const fetch = fakeGithub({ [latestPath]: () => json(release('26.3')) })

    const check = await checkTool({ fetch, token: 'secret' }, tool())

    expect(check).toEqual({
      tool: tool(),
      status: 'update',
      latest: {
        version: '26.3',
        tag: '26.3',
        url: 'https://github.com/FreeCAD/FreeCAD/releases/tag/26.3',
        publishedOn: '2026-12-03',
      },
    })
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, init] = fetch.mock.calls[0]!
    expect(url).toBe(
      'https://api.github.com/repos/FreeCAD/FreeCAD/releases/latest',
    )
    expect(init.headers).toMatchObject({
      authorization: 'Bearer secret',
      accept: 'application/vnd.github+json',
    })
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('pages through the releases when the latest one has no version number', async () => {
    const weeklies = Array.from({ length: 100 }, (_, index) =>
      release(`weekly-2026.${index}`, { prerelease: true }),
    )
    const fetch = fakeGithub({
      [latestPath]: () => json(release('nightly-builds')),
      [page(1)]: () => json(weeklies),
      [page(2)]: () =>
        json([
          release('27.0', { draft: true }),
          release('26.4', { prerelease: true }),
          release('26.3'),
          // A later maintenance release of an older line must not win.
          { ...release('1.0.3'), published_at: null },
        ]),
    })

    expect(await checkTool({ fetch }, tool())).toMatchObject({
      status: 'update',
      latest: { version: '26.3', tag: '26.3' },
    })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('gives up after five pages of pre-releases', async () => {
    const weeklies = Array.from({ length: 100 }, () =>
      release('26.4rc1', { prerelease: true }),
    )
    const fetch = fakeGithub({
      [latestPath]: () => json({ message: 'Not Found' }, 404),
      [page(1)]: () => json(weeklies),
      [page(2)]: () => json(weeklies),
      [page(3)]: () => json(weeklies),
      [page(4)]: () => json(weeklies),
      [page(5)]: () => json(weeklies),
    })

    expect(await checkTool({ fetch }, tool())).toMatchObject({
      status: 'error',
      message: 'aucune version stable parmi les 500 dernières publications',
    })
    expect(fetch).toHaveBeenCalledTimes(6)
  })

  it('reports the validated release as up to date without a token', async () => {
    const fetch = fakeGithub({ [latestPath]: () => json(release('v1.0.2')) })

    const check = await checkTool({ fetch }, tool())

    expect(check.status).toBe('up-to-date')
    expect(fetch.mock.calls[0]![1].headers).not.toHaveProperty('authorization')
  })

  it('asks for a validation when no version is validated yet', async () => {
    const fetch = fakeGithub({ [latestPath]: () => json(release('26.3')) })

    const check = await checkTool(
      { fetch },
      tool({ validatedVersion: null, validatedOn: null }),
    )

    expect(check).toMatchObject({
      status: 'unvalidated',
      latest: { version: '26.3' },
    })
  })

  it.each([
    ['a network failure', () => Promise.reject(new TypeError('fetch failed'))],
    ['an HTTP error', () => json({ message: 'Server Error' }, 500)],
    ['an unexpected body', () => json({ releases: [] })],
    ['a non-error rejection', () => Promise.reject('offline')],
  ])('turns %s into an error result', async (_, answer) => {
    const fetch = fakeGithub({ [latestPath]: answer })

    expect((await checkTool({ fetch }, tool())).status).toBe('error')
    // Only a 404 falls back to the release list.
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('names the request in an HTTP error', async () => {
    const fetch = fakeGithub({
      [latestPath]: () => json({}, 404),
      [page(1)]: () => json({}, 503),
    })

    expect(await checkTool({ fetch }, tool())).toMatchObject({
      message:
        'GitHub GET /repos/FreeCAD/FreeCAD/releases?per_page=100&page=1 : HTTP 503',
    })
  })

  it('leaves a tool without GitHub releases to a manual check', async () => {
    const fetch = fakeGithub({})
    const manual = tool({
      source: { type: 'url', url: 'https://example.org/download' },
    })

    expect(await checkTool({ fetch }, manual)).toEqual({
      tool: manual,
      status: 'manual',
      url: 'https://example.org/download',
    })
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('checkTools', () => {
  it('checks every tool, one failure not hiding the others', async () => {
    const fetch = fakeGithub({
      [latestPath]: () => json(release('26.3')),
      'GET /repos/OrcaSlicer/OrcaSlicer/releases/latest': () =>
        Promise.reject(new TypeError('fetch failed')),
    })
    const orca = tool({
      id: 'orcaslicer',
      source: { type: 'github', repository: 'OrcaSlicer/OrcaSlicer' },
    })

    const checks = await checkTools({ fetch }, [tool(), orca])

    expect(checks.map(({ status }) => status)).toEqual(['update', 'error'])
  })
})
