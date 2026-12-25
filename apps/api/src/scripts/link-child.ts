import { z } from 'zod'
import { accountEmailSchema, usernameSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { runCli, type ScriptIo } from './cli.js'

const usage = 'Usage: pnpm user:link-child username --guardian email\n'

const messages = {
  linked:
    'Child linked. Its parent opens its privileges in « Famille et droits ».\n',
  'missing-child': 'No claimed child has this identifier.\n',
  'missing-guardian': 'The guardian must be an approved adult.\n',
  'already-linked': 'The child is already linked to this adult.\n',
  limit: 'The child already has two guardians.\n',
} as const

/**
 * Links a claimed child to an approved adult, for instance a second
 * parent left without link by the migration, and returns the exit code.
 * The link opens no privilege: the adult grants them from its family page
 * (ADR 0003).
 */
export async function linkChild(
  argv: string[],
  io: Pick<ScriptIo, 'stdout' | 'stderr' | 'databaseUrl'>,
  now = new Date(),
) {
  const args = z
    .tuple([usernameSchema, z.literal('--guardian'), accountEmailSchema])
    .safeParse(argv)
  if (!args.success) {
    io.stderr.write(usage)
    return 1
  }
  const [username, , email] = args.data
  const database = await createDatabase(io.databaseUrl)
  try {
    const adult = await database.accounts.findAdult(email)
    const result = adult
      ? await database.accounts.linkChild(username, adult.id, now)
      : 'missing-guardian'
    ;(result === 'linked' ? io.stdout : io.stderr).write(messages[result])
    return result === 'linked' ? 0 : 1
  } catch {
    io.stderr.write('Could not link the child. Check the migration.\n')
    return 1
  } finally {
    await database.close()
  }
}

await runCli(import.meta, linkChild)
