import {
  githubReleasesSchema,
  type Tool,
} from '../../packages/contracts/src/tools.ts'
import { githubRequest, type GithubAccess } from './github.ts'

export interface Release {
  version: string
  tag: string
  url: string
  publishedOn: string | null
}

/** Outcome of the comparison between a tool's latest release and the manifest. */
export type ToolCheck =
  | {
      tool: Tool
      status: 'up-to-date' | 'update' | 'unvalidated'
      latest: Release
    }
  | { tool: Tool; status: 'manual'; url: string }
  | { tool: Tool; status: 'error'; message: string }

/**
 * Returns the version carried by a stable release tag (`v2.5.4`, `26.3`), or
 * null for any other tag (`v2.5.0-rc`, `26.3rc3`, `weekly-2026.12.23`).
 */
export function parseStableVersion(tag: string): string | null {
  return /^v?(\d+(?:\.\d+)*)$/i.exec(tag)?.[1] ?? null
}

/** Compares dotted version numbers; missing parts count as zero. */
export function compareVersions(left: string, right: string): number {
  const a = left.split('.').map(Number)
  const b = right.split('.').map(Number)
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference !== 0) return Math.sign(difference)
  }
  return 0
}

/**
 * Highest stable release among the latest hundred: drafts, releases flagged
 * as pre-releases and tags that are not plain version numbers are skipped.
 */
export async function fetchLatestStableRelease(
  access: GithubAccess,
  repository: string,
): Promise<Release | null> {
  const releases = githubReleasesSchema.parse(
    await githubRequest(access, `/repos/${repository}/releases?per_page=100`),
  )
  let latest: Release | null = null
  for (const release of releases) {
    const version = parseStableVersion(release.tag_name)
    if (release.draft || release.prerelease || version === null) continue
    if (latest === null || compareVersions(version, latest.version) > 0) {
      latest = {
        version,
        tag: release.tag_name,
        url: release.html_url,
        publishedOn: release.published_at?.slice(0, 10) ?? null,
      }
    }
  }
  return latest
}

export async function checkTool(
  access: GithubAccess,
  tool: Tool,
): Promise<ToolCheck> {
  if (tool.source.type === 'url') {
    return { tool, status: 'manual', url: tool.source.url }
  }
  try {
    const latest = await fetchLatestStableRelease(
      access,
      tool.source.repository,
    )
    if (latest === null) {
      return {
        tool,
        status: 'error',
        message: 'aucune version stable parmi les 100 dernières publications',
      }
    }
    const status =
      tool.validatedVersion === null
        ? 'unvalidated'
        : compareVersions(latest.version, tool.validatedVersion) > 0
          ? 'update'
          : 'up-to-date'
    return { tool, status, latest }
  } catch (error) {
    return {
      tool,
      status: 'error',
      message: error instanceof Error ? error.message : String(error),
    }
  }
}

export function checkTools(
  access: GithubAccess,
  tools: readonly Tool[],
): Promise<ToolCheck[]> {
  return Promise.all(tools.map((tool) => checkTool(access, tool)))
}
