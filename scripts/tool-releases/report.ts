import type { Tool } from '@promethee/contracts'
import type { ToolCheck } from './check.js'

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

export function validated(tool: Tool): string {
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
