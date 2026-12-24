// Compares the latest stable release of each tool listed in
// content/tools.json with the version the courses were validated on.
// Usage: node scripts/check-tool-releases.ts [--sync-issues]
// The procedure is described in docs/veille-versions-outils.md.
import { appendFile, readFile } from 'node:fs/promises'
import { runReleaseCheck } from './tool-releases/run.ts'

process.exitCode = await runReleaseCheck({
  argv: process.argv.slice(2),
  env: process.env,
  fetch,
  readManifest: () =>
    readFile(new URL('../content/tools.json', import.meta.url), 'utf8'),
  write: (text) => process.stdout.write(text),
  appendSummary: (path, text) => appendFile(path, text, 'utf8'),
  today: new Date().toISOString().slice(0, 10),
})
