import { describe, expect, it, vi } from 'vitest'
import { runReleaseCheck, type RunOptions } from './run.js'
import { fakeGithub, json, release, tool } from './test/fake-github.js'

const releasesPath = 'GET /repos/FreeCAD/FreeCAD/releases/latest'
const manifest = JSON.stringify({ tools: [tool()] })

function options(overrides: Partial<RunOptions> = {}) {
  const output: string[] = []
  const run: RunOptions = {
    argv: [],
    env: {},
    fetch: fakeGithub({ [releasesPath]: () => json(release('26.3')) }),
    readManifest: () => Promise.resolve(manifest),
    write: (text) => output.push(text),
    appendSummary: vi.fn(() => Promise.resolve()),
    today: '2026-12-24',
    ...overrides,
  }
  return { run, output }
}

describe('runReleaseCheck', () => {
  it('prints the report and copies it to the run summary', async () => {
    const { run, output } = options({
      env: { GITHUB_STEP_SUMMARY: '/tmp/summary.md' },
    })

    expect(await runReleaseCheck(run)).toBe(0)
    expect(output.join('')).toContain('| FreeCAD | 1.0.2 (2026-06-01) | [26.3]')
    expect(run.appendSummary).toHaveBeenCalledWith('/tmp/summary.md', output[0])
  })

  it('opens the issues with --sync-issues', async () => {
    const { run, output } = options({
      argv: ['--sync-issues'],
      env: { GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'family/promethee' },
      fetch: fakeGithub({
        [releasesPath]: () => json(release('26.3')),
        'GET /repos/family/promethee/issues?state=open&labels=tool-release-watch&per_page=100&page=1':
          () => json([]),
        'POST /repos/family/promethee/labels': () => json({}, 201),
        'POST /repos/family/promethee/issues': () => json({ number: 12 }, 201),
      }),
    })

    expect(await runReleaseCheck(run)).toBe(0)
    expect(output.at(-1)).toBe('Issue #12 (freecad) : created\n')
    expect(run.appendSummary).not.toHaveBeenCalled()
  })

  it('refuses --sync-issues without a token and a repository', async () => {
    const { run, output } = options({
      argv: ['--sync-issues'],
      env: { GITHUB_REPOSITORY: 'family/promethee' },
    })

    expect(await runReleaseCheck(run)).toBe(2)
    expect(output).toEqual([
      '--sync-issues demande GITHUB_TOKEN et GITHUB_REPOSITORY.\n',
    ])
  })

  it('exits with 1 when a release could not be read', async () => {
    const { run, output } = options({
      fetch: fakeGithub({
        [releasesPath]: () => Promise.reject(new TypeError('fetch failed')),
      }),
    })

    expect(await runReleaseCheck(run)).toBe(1)
    expect(output.join('')).toContain('| fetch failed | Erreur |')
  })

  it('rejects an invalid manifest', async () => {
    const { run } = options({
      readManifest: () => Promise.resolve('{"tools":[]}'),
    })

    await expect(runReleaseCheck(run)).rejects.toThrow()
  })
})
