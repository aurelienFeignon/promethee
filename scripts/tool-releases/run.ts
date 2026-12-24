import { toolsManifestSchema } from '@promethee/contracts'
import { checkTool } from './check.js'
import type { Fetch } from './github.js'
import { syncIssues } from './issues.js'
import { renderReport } from './report.js'

export interface RunOptions {
  argv: readonly string[]
  env: Readonly<Record<string, string | undefined>>
  fetch: Fetch
  readManifest: () => Promise<string>
  write: (text: string) => void
  appendSummary: (path: string, text: string) => Promise<void>
  today: string
}

/**
 * Checks every tool of the manifest, prints the markdown report and, with
 * `--sync-issues`, opens or updates the matching issues. Returns the exit
 * code: 1 when a release could not be read, so the scheduled run shows red.
 */
export async function runReleaseCheck(options: RunOptions): Promise<number> {
  const { env } = options
  const syncing = options.argv.includes('--sync-issues')
  if (syncing && (!env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY)) {
    options.write('--sync-issues demande GITHUB_TOKEN et GITHUB_REPOSITORY.\n')
    return 2
  }
  const manifest = toolsManifestSchema.parse(
    JSON.parse(await options.readManifest()),
  )
  const access = { fetch: options.fetch, token: env.GITHUB_TOKEN }
  const checks = await Promise.all(
    manifest.tools.map((tool) => checkTool(access, tool)),
  )
  const report = renderReport(checks, options.today)
  options.write(report)
  if (env.GITHUB_STEP_SUMMARY) {
    await options.appendSummary(env.GITHUB_STEP_SUMMARY, report)
  }
  if (syncing) {
    const actions = await syncIssues(
      access,
      env.GITHUB_REPOSITORY as string,
      checks,
    )
    for (const { toolId, action, number } of actions) {
      options.write(`Issue #${number} (${toolId}) : ${action}\n`)
    }
  }
  return checks.some(({ status }) => status === 'error') ? 1 : 0
}
