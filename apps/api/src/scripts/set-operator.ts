import { z } from 'zod'
import { accountEmailSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { runCli, type ScriptIo } from './cli.js'

/**
 * Gives the operator flag to an approved adult, by its email, and takes
 * it from the former operator; returns the exit code.
 */
export async function setOperator(
  argv: string[],
  io: Pick<ScriptIo, 'stdout' | 'stderr' | 'databaseUrl'>,
) {
  const args = z.tuple([accountEmailSchema]).safeParse(argv)
  if (!args.success) {
    io.stderr.write('Usage: pnpm user:set-operator email\n')
    return 1
  }
  const database = await createDatabase(io.databaseUrl)
  try {
    const adult = await database.accounts.findAdult(args.data[0])
    if (!adult || !(await database.accounts.setOperator(adult.id))) {
      io.stderr.write('The operator must be an approved adult.\n')
      return 1
    }
    io.stdout.write('Operator updated.\n')
    return 0
  } catch {
    io.stderr.write('Could not change the operator. Check the migration.\n')
    return 1
  } finally {
    await database.close()
  }
}

await runCli(import.meta, setOperator)
