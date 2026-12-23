import { z } from 'zod'
import { usernameSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { parseBirthMonth } from '../modules/auth/age.js'
import { runCli, type ScriptIo } from './cli.js'

/** Sets or clears the birth month of a learner and returns the exit code. */
export async function setUserBirth(
  argv: string[],
  io: Pick<ScriptIo, 'stdout' | 'stderr' | 'databaseUrl'>,
  now = new Date(),
) {
  const args = z.tuple([usernameSchema, z.string()]).safeParse(argv)
  if (!args.success) {
    io.stderr.write('Usage: pnpm user:set-birth username YYYY-MM|none\n')
    return 1
  }
  const [username, value] = args.data
  const birth = value === 'none' ? null : parseBirthMonth(value, now)
  if (value !== 'none' && !birth) {
    io.stderr.write(
      'Birth month must be a past YYYY-MM giving an age from 3 to 18.\n',
    )
    return 1
  }

  const database = await createDatabase(io.databaseUrl)
  try {
    const result = await database.auth.setBirthMonth(username, birth)
    if (result === 'missing') {
      io.stderr.write('Account not found.\n')
      return 1
    }
    if (result === 'not-learner') {
      io.stderr.write('Only a learner account has a birth month.\n')
      return 1
    }
    io.stdout.write(
      birth
        ? 'Account birth month updated.\n'
        : 'Account birth month removed.\n',
    )
    return 0
  } catch {
    io.stderr.write('Could not update the birth month. Check the migration.\n')
    return 1
  } finally {
    await database.close()
  }
}

await runCli(import.meta, setUserBirth)
