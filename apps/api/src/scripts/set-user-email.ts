import { z } from 'zod'
import { accountEmailSchema, usernameSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { runCli, type ScriptIo } from './cli.js'

/**
 * Sets the email an adult signs in with, by its identifier, and returns
 * the exit code. A child has no email (ADR 0003).
 */
export async function setUserEmail(
  argv: string[],
  io: Pick<ScriptIo, 'stdout' | 'stderr' | 'databaseUrl'>,
) {
  const args = z.tuple([usernameSchema, accountEmailSchema]).safeParse(argv)

  if (!args.success) {
    io.stderr.write('Usage: pnpm user:set-email username email\n')
    return 1
  }

  const database = await createDatabase(io.databaseUrl)
  try {
    const result = await database.auth.setAccountEmail(...args.data)
    if (result === 'updated') {
      io.stdout.write('Account email updated.\n')
      return 0
    }
    io.stderr.write(
      result === 'child'
        ? 'A child account has no email.\n'
        : 'Account not found.\n',
    )
    return 1
  } catch {
    io.stderr.write(
      'Could not update the email. Check the migration and email availability.\n',
    )
    return 1
  } finally {
    await database.close()
  }
}

await runCli(import.meta, setUserEmail)
