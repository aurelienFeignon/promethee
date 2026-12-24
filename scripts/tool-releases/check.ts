import {
  githubReleaseSchema,
  githubReleasesSchema,
  type GithubRelease,
  type Tool,
} from '../../packages/contracts/src/tools.ts'
import { GithubError, githubRequest, type GithubAccess } from './github.ts'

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

const pageSize = 100
const maxPages = 5

function stableRelease(release: GithubRelease): Release | null {
  const version = parseStableVersion(release.tag_name)
  if (release.draft || release.prerelease || version === null) return null
  return {
    version,
    tag: release.tag_name,
    url: release.html_url,
    publishedOn: release.published_at?.slice(0, 10) ?? null,
  }
}

/**
 * Latest stable release. GitHub's `releases/latest` answers first; when it
 * has none (404) or names a tag that is not a plain version number, the
 * highest stable release among the latest five hundred is kept instead:
 * drafts, pre-releases and tags such as `weekly-2026.12.23` are skipped.
 */
export async function fetchLatestStableRelease(
  access: GithubAccess,
  repository: string,
): Promise<Release | null> {
  try {
    const latest = stableRelease(
      githubReleaseSchema.parse(
        await githubRequest(access, `/repos/${repository}/releases/latest`),
      ),
    )
    if (latest) return latest
  } catch (error) {
    if (!(error instanceof GithubError) || error.status !== 404) throw error
  }
  let highest: Release | null = null
  for (let page = 1; page <= maxPages; page++) {
    const releases = githubReleasesSchema.parse(
      await githubRequest(
        access,
        `/repos/${repository}/releases?per_page=${pageSize}&page=${page}`,
      ),
    )
    for (const release of releases) {
      const candidate = stableRelease(release)
      if (
        candidate &&
        (highest === null ||
          compareVersions(candidate.version, highest.version) > 0)
      ) {
        highest = candidate
      }
    }
    if (releases.length < pageSize) break
  }
  return highest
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
        message: 'aucune version stable parmi les 500 dernières publications',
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
