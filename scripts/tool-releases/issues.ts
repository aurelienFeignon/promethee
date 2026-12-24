import type { ToolCheck } from './check.js'
import {
  createdIssueSchema,
  GithubError,
  githubIssueSchema,
  githubPages,
  githubRequest,
  type GithubAccess,
  type GithubIssue,
} from './github.js'
import { procedurePath, validated } from './report.js'

export interface IssueAction {
  toolId: string
  action: 'created' | 'updated' | 'unchanged'
  number: number
}

const issueLabel = 'tool-release-watch'
/** Author of the issues opened by the workflow with its GITHUB_TOKEN. */
const issueAuthor = 'github-actions[bot]'

async function listOpenIssues(
  access: GithubAccess,
  repository: string,
): Promise<GithubIssue[]> {
  const issues = await githubPages(
    access,
    `/repos/${repository}/issues?state=open&labels=${issueLabel}`,
    githubIssueSchema,
  )
  // Pull requests and issues of other authors never count, marker or not.
  return issues.filter(
    ({ pull_request, user }) => !pull_request && user?.login === issueAuthor,
  )
}

/** Hidden marker that ties an issue to a tool across versions. */
export function issueMarker(toolId: string): string {
  return `<!-- tool-release-watch:${toolId} -->`
}

export interface IssueText {
  title: string
  body: string
}

/**
 * Issue asking to walk the courses through a release that is not validated
 * yet. Null when nothing needs doing, or when no course uses the tool.
 */
export function issueFor(check: ToolCheck): IssueText | null {
  if (check.status !== 'update' && check.status !== 'unvalidated') return null
  const { tool, latest } = check
  if (tool.courses.length === 0) return null
  const courses = tool.courses.join(', ')
  return {
    title:
      check.status === 'update'
        ? `Nouvelle version de ${tool.name} (${latest.version}) : revalider les parcours ${courses}`
        : `Version de ${tool.name} à valider (${latest.version}) : parcours ${courses}`,
    body: [
      issueMarker(tool.id),
      `${tool.name} ${latest.version} est la dernière version stable${
        latest.publishedOn ? `, publiée le ${latest.publishedOn}` : ''
      } : [notes de version](${latest.url}).`,
      '',
      `Version validée dans \`content/tools.json\` : ${validated(tool)}.`,
      '',
      'Parcours à dérouler sur cette version :',
      '',
      ...tool.courses.map((slug) => `- [ ] \`${slug}\``),
      '',
      `Suivre \`${procedurePath}\` : dérouler les leçons, corriger le contenu si besoin, mettre à jour \`content/tools.json\`, puis fermer cette issue.`,
      '',
      '_Issue tenue à jour par le workflow « Veille des versions d’outils »._',
    ].join('\n'),
  }
}

function findIssue(open: readonly GithubIssue[], toolId: string) {
  return open.find((issue) => issue.body?.includes(issueMarker(toolId)))
}

/** Creates the label, which GitHub refuses with a 422 when it exists. */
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
 * two open issues. The title names the version and the courses: an issue is
 * rewritten only when it changes.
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
  const needsLabel = wanted.some(({ toolId }) => !findIssue(open, toolId))
  if (needsLabel) await ensureLabel(access, repository)
  const actions: IssueAction[] = []
  // One request at a time: GitHub discourages concurrent writes.
  for (const { toolId, title, body } of wanted) {
    const existing = findIssue(open, toolId)
    if (!existing) {
      const { number } = createdIssueSchema.parse(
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
