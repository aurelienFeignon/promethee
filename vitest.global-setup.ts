import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ensureOpenscad, openscadAsset } from './scripts/openscad/asset.js'

/**
 * Migrates one SQLite template for the whole run. Test files copy it instead
 * of each spawning the Prisma CLI, which dominated the integration suite.
 */
export default async function setup() {
  // The templates render with the pinned OpenSCAD build (ADR 0006, T7).
  await ensureOpenscad(
    join(
      import.meta.dirname,
      'apps/web/public/openscad',
      openscadAsset.version,
    ),
  )
  const folder = await mkdtemp(join(tmpdir(), 'promethee-template-'))
  const file = join(folder, 'template.db')
  execFileSync('pnpm', ['db:migrate'], {
    cwd: import.meta.dirname,
    env: { ...process.env, DATABASE_URL: pathToFileURL(file).href },
    stdio: 'pipe',
  })
  // Workers inherit the environment of the main process.
  process.env.PROMETHEE_TEST_DATABASE = file
  return () => rm(folder, { recursive: true, force: true })
}
