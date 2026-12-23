import { z } from 'zod'
import { accountEmailSchema, usernameSchema } from '@promethee/contracts'
import { createDatabase } from '@promethee/database'
import { environment } from '../config.js'

interface Output {
  write(text: string): unknown
}

/** Updates the email of an account and returns the exit code. */
export async function setUserEmail(
  argv: string[],
  io: { stdout: Output; stderr: Output; databaseUrl: string },
) {
  const args = z.tuple([usernameSchema, accountEmailSchema]).safeParse(argv)

  if (!args.success) {
    io.stderr.write('Usage: pnpm user:set-email username email\n')
    return 1
  }

  const database = await createDatabase(io.databaseUrl)
  try {
    if (await database.auth.setAccountEmail(...args.data)) {
      io.stdout.write('Account email updated.\n')
      return 0
    }
    io.stderr.write('Account not found.\n')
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

// The CLI entry point only wires the process streams to the tested function.
/* v8 ignore next */
if (import.meta.main) {
  const code = await setUserEmail(process.argv.slice(2), {
    stdout: process.stdout,
    stderr: process.stderr,
    databaseUrl: environment.DATABASE_URL,
  })
  if (code) process.exit(code)
}
