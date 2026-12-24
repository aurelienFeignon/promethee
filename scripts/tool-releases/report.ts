import type { Tool } from '../../packages/contracts/src/tools.ts'
import type { ToolCheck } from './check.ts'

export const procedurePath = 'docs/veille-versions-outils.md'

const statusLabels: Record<ToolCheck['status'], string> = {
  'up-to-date': 'À jour',
  update: 'Nouvelle version : revalider',
  unvalidated: 'Version à valider',
  manual: 'Suivi manuel',
  error: 'Erreur',
}

/** Keeps external text from breaking a markdown table cell. */
function cell(text: string): string {
  return text.replaceAll('|', '\\|').replaceAll(/\s+/g, ' ')
}

function validated(tool: Tool): string {
  return tool.validatedVersion === null
    ? 'à valider'
    : `${tool.validatedVersion} (${tool.validatedOn})`
}

function courseList(tool: Tool): string {
  return tool.courses.length === 0
    ? 'aucun'
    : tool.courses.map((slug) => `\`${slug}\``).join(', ')
}

function latestCell(check: ToolCheck): string {
  switch (check.status) {
    case 'manual':
      return `[page officielle](${check.url})`
    case 'error':
      return cell(check.message)
    default:
      return `[${check.latest.version}](${check.latest.url})${
        check.latest.publishedOn ? ` du ${check.latest.publishedOn}` : ''
      }`
  }
}

/** Markdown summary of every check, for the console and the run summary. */
export function renderReport(
  checks: readonly ToolCheck[],
  day: string,
): string {
  const rows = checks.map(
    (check) =>
      `| ${cell(check.tool.name)} | ${validated(check.tool)} | ${latestCell(check)} | ${statusLabels[check.status]} | ${courseList(check.tool)} |`,
  )
  return [
    `# Veille des versions d’outils du ${day}`,
    '',
    '| Outil | Version validée | Dernière version stable | État | Parcours |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    `Procédure de validation : \`${procedurePath}\`.`,
    '',
  ].join('\n')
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
