import {
  githubIssueSchema,
  githubIssuesSchema,
  type GithubIssue,
} from '../../packages/contracts/src/tools.ts'
import type { ToolCheck } from './check.ts'
import { GithubError, githubRequest, type GithubAccess } from './github.ts'
import { issueFor, issueMarker } from './report.ts'

export interface IssueAction {
  toolId: string
  action: 'created' | 'updated' | 'unchanged'
  number: number
}

const pageSize = 100
export const issueLabel = 'tool-release-watch'
/** Author of the issues opened by the workflow with its GITHUB_TOKEN. */
export const issueAuthor = 'github-actions[bot]'

async function listOpenIssues(
  access: GithubAccess,
  repository: string,
): Promise<GithubIssue[]> {
  const issues: GithubIssue[] = []
  for (let page = 1; ; page++) {
    const batch = githubIssuesSchema.parse(
      await githubRequest(
        access,
        `/repos/${repository}/issues?state=open&labels=${issueLabel}&per_page=${pageSize}&page=${page}`,
      ),
    )
    // Pull requests and issues of other authors never count, marker or not.
    issues.push(
      ...batch.filter(
        ({ pull_request, user }) =>
          !pull_request && user?.login === issueAuthor,
      ),
    )
    if (batch.length < pageSize) return issues
  }
}

/** Creates the label once; GitHub answers 422 when it already exists. */
async function ensureLabel(access: GithubAccess, repository: string) {
  try {
    await githubRequest(access, `/repos/${repository}/labels`, {
      method: 'POST',
      body: {
        name: issueLabel,
        color: 'c5def5',
        description: 'Version d’outil à valider (veille hebdomadaire)',
      },
    })
  } catch (error) {
    if (!(error instanceof GithubError) || error.status !== 422) throw error
  }
}

/**
 * Opens one issue per tool that needs a validation, or rewrites the open one
 * found through its label, its author and its marker, so a tool never has
 * two open issues. The title
 * names the version and the courses: an issue is rewritten only when it
 * changes.
 */
export async function syncIssues(
  access: GithubAccess,
  repository: string,
  checks: readonly ToolCheck[],
): Promise<IssueAction[]> {
  const wanted = checks.flatMap((check) => {
    const text = issueFor(check)
    return text ? [{ toolId: check.tool.id, ...text }] : []
  })
  if (wanted.length === 0) return []
  const open = await listOpenIssues(access, repository)
  const actions: IssueAction[] = []
  let labelReady = false
  // One request at a time: GitHub discourages concurrent writes.
  for (const { toolId, title, body } of wanted) {
    const existing = open.find((issue) =>
      issue.body?.includes(issueMarker(toolId)),
    )
    if (!existing) {
      if (!labelReady) {
        await ensureLabel(access, repository)
        labelReady = true
      }
      const { number } = githubIssueSchema.parse(
        await githubRequest(access, `/repos/${repository}/issues`, {
          method: 'POST',
          body: { title, body, labels: [issueLabel] },
        }),
      )
      actions.push({ toolId, action: 'created', number })
    } else if (existing.title === title) {
      // Same version and courses: keep the body and the boxes already ticked.
      actions.push({ toolId, action: 'unchanged', number: existing.number })
    } else {
      await githubRequest(
        access,
        `/repos/${repository}/issues/${existing.number}`,
        { method: 'PATCH', body: { title, body } },
      )
      actions.push({ toolId, action: 'updated', number: existing.number })
    }
  }
  return actions
}
